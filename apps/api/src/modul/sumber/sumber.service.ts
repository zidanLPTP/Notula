import crypto from 'node:crypto';
import {
  BATAS_BARIS_TEKS,
  validasiBerkasAudio,
  type DetailSumberDto,
  type MasukanBuatSumber,
  type MetaSumberDto,
  type PeringatanDuplikatDto,
  type ResponBuatSumberDto,
  type RetentionPolicy,
  type SumberDto,
} from '@notula/shared';
import { GalatUraiSumber, parseSource } from '@notula/nlp';
import type { KonfigurasiEnv } from '../../config/env.js';
import { GalatAplikasi } from '../../infra/error.js';
import type { AntreanRepository } from '../antrean/antrean.repository.js';
import type { PengelolaWorker } from '../antrean/worker.js';
import type { ProyekRepository } from '../proyek/proyek.repository.js';
import type { SumberRepository } from './sumber.repository.js';

function hitungHashKonten(teks: string): string {
  const bersih = teks.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  return crypto.createHash('sha256').update(bersih, 'utf8').digest('hex');
}

function hitungTanggalHapus(retensi: RetentionPolicy, referensiMs: number): string | null {
  if (retensi === '7d') {
    return new Date(referensiMs + 7 * 24 * 60 * 60 * 1000).toISOString();
  }
  if (retensi === '30d') {
    return new Date(referensiMs + 30 * 24 * 60 * 60 * 1000).toISOString();
  }
  return null;
}

export class SumberService {
  constructor(
    private readonly repo: SumberRepository,
    private readonly proyekRepo: ProyekRepository,
    private readonly env: KonfigurasiEnv,
    private readonly antreanRepo?: AntreanRepository,
    private readonly worker?: PengelolaWorker,
  ) {}

  async daftarPerProyek(workspaceId: string, projectId: string): Promise<SumberDto[]> {
    const proyek = await this.proyekRepo.cariDenganId(workspaceId, projectId);
    if (!proyek) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }
    return this.repo.daftarPerProyek(workspaceId, projectId);
  }

  async ambilDetail(workspaceId: string, sourceId: string): Promise<DetailSumberDto> {
    const detail = await this.repo.ambilDetail(workspaceId, sourceId);
    if (!detail) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Sumber tidak ditemukan.');
    }
    return detail;
  }

  async buatSumber(params: {
    workspaceId: string;
    userId: string;
    tz: string;
    projectId: string;
    masukan: MasukanBuatSumber;
  }): Promise<ResponBuatSumberDto> {
    const { workspaceId, userId, tz, projectId, masukan } = params;
    const proyek = await this.proyekRepo.cariDenganId(workspaceId, projectId);
    if (!proyek) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }

    const batasByteTeks = this.env.UPLOAD_MAX_TEXT_KB * 1024;
    if (Buffer.byteLength(masukan.raw_text, 'utf8') > batasByteTeks) {
      throw new GalatAplikasi(
        413,
        'MUATAN_TERLALU_BESAR',
        `Ukuran teks melebihi batas maksimal ${this.env.UPLOAD_MAX_TEXT_KB} KB.`,
      );
    }

    if (masukan.type === 'audio' && masukan.audio_meta) {
      const cekAudio = validasiBerkasAudio(
        {
          name: masukan.audio_meta.file_name,
          size: masukan.audio_meta.size_bytes,
          type: masukan.audio_meta.mime_type,
        },
        this.env.UPLOAD_MAX_AUDIO_MB,
      );
      if (!cekAudio.valid) {
        const status = cekAudio.kode === 'UKURAN_AUDIO_MELEBIHI_BATAS' ? 413 : 400;
        const kode =
          cekAudio.kode === 'UKURAN_AUDIO_MELEBIHI_BATAS'
            ? 'MUATAN_TERLALU_BESAR'
            : 'VALIDASI_GAGAL';
        throw new GalatAplikasi(status, kode, cekAudio.pesan);
      }
    }

    const contentHash = hitungHashKonten(masukan.raw_text);
    const duplikatLama = await this.repo.cariDuplikatDalamProyek(workspaceId, projectId, contentHash);
    const duplicateWarning: PeringatanDuplikatDto | null = duplikatLama
      ? {
          existing_source_id: duplikatLama.id,
          existing_title: duplikatLama.title,
          message: `Isi catatan ini identik dengan sumber "${duplikatLama.title}" di proyek ini.`,
        }
      : null;

    const hasilUrai = this.jalankanUraiAman({
      rawText: masukan.raw_text,
      type: masukan.type,
      tz,
      occurredAt: masukan.occurred_at ?? null,
      singleSpeakerOwner: masukan.single_speaker_owner,
      maxBytes: batasByteTeks,
    });

    const sourceId = crypto.randomUUID();
    const sekarangMs = Date.now();
    const sekarangIso = new Date(sekarangMs).toISOString();

    const gabunganPeserta = Array.from(
      new Set([...(masukan.participants ?? []), ...hasilUrai.participants]),
    );

    const metaObj: MetaSumberDto = {
      detected_format: hasilUrai.detected_format,
      has_speakers: hasilUrai.has_speakers,
      single_speaker_owner: hasilUrai.single_speaker_owner,
      participants: gabunganPeserta,
      filtered_system_count: hasilUrai.filtered_system_count,
      line_count: hasilUrai.line_count,
      parse_ms: hasilUrai.parseMs,
      ...(masukan.pilihanMesin ? { pilihanMesin: masukan.pilihanMesin } : {}),
      audio_file_name: masukan.audio_meta?.file_name ?? null,
      audio_size_bytes: masukan.audio_meta?.size_bytes ?? null,
      stt_adapter: masukan.audio_meta?.adapter ?? null,
    };

    const gunakanAntrean = Boolean(this.antreanRepo);
    const hapusSegeraTanpaAntrean =
      !gunakanAntrean && masukan.retention === 'delete_after_processing';
    const segmenUntukSimpan = hapusSegeraTanpaAntrean
      ? []
      : hasilUrai.segments.map((s) => ({
          id: crypto.randomUUID(),
          source_id: sourceId,
          idx: s.idx,
          speaker_label: s.speaker_label,
          is_phone_label: s.is_phone_label,
          person_id: null,
          ts: s.ts,
          start_ms: s.start_ms,
          end_ms: s.end_ms,
          text: s.text,
        }));

    const detail = await this.repo.simpanBaru({
      sumber: {
        id: sourceId,
        workspace_id: workspaceId,
        project_id: projectId,
        type: masukan.type,
        title: masukan.title,
        occurred_at: masukan.occurred_at ?? null,
        content_hash: contentHash,
        raw_text: hapusSegeraTanpaAntrean ? null : masukan.raw_text,
        meta: metaObj as unknown as Record<string, unknown>,
        status: gunakanAntrean ? 'pending' : 'done',
        progress_step: gunakanAntrean
          ? 'Menunggu antrean ekstraksi...'
          : hapusSegeraTanpaAntrean
            ? 'Segmen selesai diurai; teks mentah dibersihkan sesuai retensi.'
            : 'Segmen sumber siap diperiksa.',
        retention: masukan.retention,
        delete_at: hitungTanggalHapus(masukan.retention, sekarangMs),
        created_by: userId,
        created_at: sekarangIso,
        error: null,
      },
      segmenList: segmenUntukSimpan,
    });

    if (this.antreanRepo) {
      await this.antreanRepo.antrekanJob('extract_source', { sourceId, mode: 'initial' });
      this.worker?.bangunkan();
    }

    return {
      source: detail.source,
      segments: detail.segments,
      duplicate_warning: duplicateWarning,
    };
  }

  async prosesUlang(params: {
    workspaceId: string;
    sourceId: string;
    tz: string;
  }): Promise<DetailSumberDto> {
    const sumber = await this.repo.cariDenganId(params.workspaceId, params.sourceId);
    if (!sumber) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Sumber tidak ditemukan.');
    }
    if (!sumber.raw_text) {
      throw new GalatAplikasi(
        400,
        'VALIDASI_GAGAL',
        'Teks mentah sudah dihapus sehingga sumber tidak dapat diproses ulang.',
      );
    }

    const batasByteTeks = this.env.UPLOAD_MAX_TEXT_KB * 1024;
    const hasilUrai = this.jalankanUraiAman({
      rawText: sumber.raw_text,
      type: sumber.type,
      tz: params.tz,
      occurredAt: sumber.occurred_at,
      singleSpeakerOwner: sumber.meta.single_speaker_owner,
      maxBytes: batasByteTeks,
    });

    const metaBaru: MetaSumberDto = {
      ...sumber.meta,
      detected_format: hasilUrai.detected_format,
      has_speakers: hasilUrai.has_speakers,
      participants: hasilUrai.participants,
      filtered_system_count: hasilUrai.filtered_system_count,
      line_count: hasilUrai.line_count,
      parse_ms: hasilUrai.parseMs,
    };

    const segmenBaru = hasilUrai.segments.map((s) => ({
      id: crypto.randomUUID(),
      source_id: sumber.id,
      idx: s.idx,
      speaker_label: s.speaker_label,
      is_phone_label: s.is_phone_label,
      person_id: null,
      ts: s.ts,
      start_ms: s.start_ms,
      end_ms: s.end_ms,
      text: s.text,
    }));

    const gunakanAntrean = Boolean(this.antreanRepo);
    const hasil = await this.repo.simpanHasilProsesUlang({
      workspaceId: params.workspaceId,
      sourceId: params.sourceId,
      metaObj: metaBaru as unknown as Record<string, unknown>,
      status: gunakanAntrean ? 'pending' : 'done',
      progressStep: gunakanAntrean
        ? 'Menunggu antrean ekstraksi ulang...'
        : 'Sumber berhasil diproses ulang.',
      segmenList: segmenBaru,
    });

    if (!hasil) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Sumber tidak ditemukan.');
    }

    if (this.antreanRepo) {
      await this.antreanRepo.antrekanJob('extract_source', {
        sourceId: params.sourceId,
        mode: 'reprocess',
      });
      this.worker?.bangunkan();
    }

    return hasil;
  }

  async hapusTeksMentah(workspaceId: string, sourceId: string): Promise<SumberDto> {
    const diperbarui = await this.repo.hapusTeksMentah(workspaceId, sourceId);
    if (!diperbarui) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Sumber tidak ditemukan.');
    }
    return diperbarui;
  }

  private jalankanUraiAman(masukan: {
    rawText: string;
    type: 'text' | 'audio';
    tz: string;
    occurredAt: string | null;
    singleSpeakerOwner: boolean;
    maxBytes: number;
  }) {
    const mulai = performance.now();
    try {
      const hasil = parseSource({
        rawText: masukan.rawText,
        type: masukan.type,
        tz: masukan.tz,
        occurredAt: masukan.occurredAt,
        singleSpeakerOwner: masukan.singleSpeakerOwner,
        maxBytes: masukan.maxBytes,
        maxLines: BATAS_BARIS_TEKS,
      });
      return {
        ...hasil,
        parseMs: Number((performance.now() - mulai).toFixed(2)),
      };
    } catch (err) {
      if (err instanceof GalatUraiSumber) {
        if (err.kode === 'UKURAN_MELEBIHI_BATAS') {
          throw new GalatAplikasi(413, 'MUATAN_TERLALU_BESAR', err.message);
        }
        throw new GalatAplikasi(400, 'VALIDASI_GAGAL', err.message);
      }
      throw err;
    }
  }
}
