import {
  konversiResponsSttEksternal,
  validasiBerkasAudio,
  type HasilTranskripStt,
  type ResponsSttEksternal,
  type SttTranskripsiInput,
} from '@notula/shared';
import type { KonfigurasiEnv } from '../../config/env.js';
import { dekripsiKunciApi } from '../../infra/enkripsi-kunci.js';
import { GalatAplikasi } from '../../infra/error.js';
import { validasiBaseUrlLlm } from '../../infra/validasi-ssrf.js';
import type { PengaturanRepository } from '../pengaturan/pengaturan.repository.js';

export type FungsiFetchStt = typeof globalThis.fetch;

export class SttService {
  constructor(
    private readonly pengaturanRepo: PengaturanRepository,
    private readonly env: KonfigurasiEnv,
    private readonly fetchImpl: FungsiFetchStt = globalThis.fetch,
  ) {}

  async transkripsiEksternal(
    workspaceId: string,
    input: SttTranskripsiInput,
  ): Promise<HasilTranskripStt> {
    let bufferAudio: Buffer;
    try {
      bufferAudio = Buffer.from(input.audio_base64, 'base64');
    } catch {
      throw new GalatAplikasi(400, 'VALIDASI_GAGAL', 'Data audio tidak valid.');
    }

    const cekBerkas = validasiBerkasAudio(
      {
        name: input.file_name,
        size: bufferAudio.byteLength,
        type: input.mime_type,
      },
      this.env.UPLOAD_MAX_AUDIO_MB,
    );
    if (!cekBerkas.valid) {
      const status = cekBerkas.kode === 'UKURAN_AUDIO_MELEBIHI_BATAS' ? 413 : 400;
      const kode =
        cekBerkas.kode === 'UKURAN_AUDIO_MELEBIHI_BATAS'
          ? 'MUATAN_TERLALU_BESAR'
          : 'VALIDASI_GAGAL';
      throw new GalatAplikasi(status, kode, cekBerkas.pesan);
    }

    const pengaturan = await this.pengaturanRepo.ambilPengaturanMentah(workspaceId);
    const urlMentah = (input.base_url ?? pengaturan?.base_url ?? '').trim();
    if (!urlMentah || (!input.base_url && pengaturan?.mode === 'off')) {
      throw new GalatAplikasi(
        400,
        'STT_BELUM_DIATUR',
        'Layanan transkripsi eksternal belum diatur di pengaturan workspace.',
      );
    }

    const urlAman = await validasiBaseUrlLlm(urlMentah, this.env.ALLOW_LOCAL_LLM_URL);
    const kunciApi = pengaturan?.api_key_enc
      ? dekripsiKunciApi(pengaturan.api_key_enc, this.env.ENCRYPTION_KEY)
      : undefined;

    const form = new FormData();
    const tipeBlob = input.mime_type || 'application/octet-stream';
    form.append(
      'file',
      new Blob([new Uint8Array(bufferAudio)], { type: tipeBlob }),
      input.file_name,
    );
    form.append('model', input.model ?? 'whisper-1');
    form.append('language', input.language);
    form.append('response_format', 'verbose_json');

    const endpoint = `${urlAman.toString().replace(/\/$/, '')}/audio/transcriptions`;
    const headers: Record<string, string> = {};
    if (kunciApi) {
      headers.Authorization = `Bearer ${kunciApi}`;
    }

    let respons: Response;
    try {
      respons = await this.fetchImpl(endpoint, {
        method: 'POST',
        headers,
        body: form,
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      throw new GalatAplikasi(
        502,
        'LAYANAN_STT_GAGAL',
        'Gagal menghubungi layanan transkripsi eksternal.',
      );
    }

    if (!respons.ok) {
      throw new GalatAplikasi(
        502,
        'LAYANAN_STT_GAGAL',
        `Layanan transkripsi eksternal mengembalikan status ${respons.status}.`,
      );
    }

    const payload = (await respons.json()) as ResponsSttEksternal;
    return konversiResponsSttEksternal(payload);
  }
}
