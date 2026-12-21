import { describe, expect, it } from 'vitest';
import { deduplikasiItemLintasSegmen, validasiTanggalWajar } from './deduplikasi.js';
import { extract } from './ekstrak.js';
import { ekstrakKlausaFokus } from './judul.js';
import { deteksiModeDokumen } from './mode-dokumen.js';
import { resolveDates } from './tanggal.js';
import type { HasilUraiSumber } from '../pengurai/tipe-pengurai.js';
import type { ItemEkstraksi } from './tipe-ekstraksi.js';

function buatSumber(
  daftarTeks: string[],
  hasSpeakers = false,
): HasilUraiSumber {
  let offset = 0;
  const segments = daftarTeks.map((text, idx) => {
    const start = offset;
    const end = offset + text.length;
    offset = end + 1;
    return {
      idx,
      speaker_label: hasSpeakers ? (idx % 2 === 0 ? 'Raka' : 'Dina') : null,
      is_phone_label: false,
      ts: null,
      start_ms: null,
      end_ms: null,
      text,
      offset_start: start,
      offset_end: end,
    };
  });
  return {
    detected_format: hasSpeakers ? 'plain_dialog' : 'free_text',
    has_speakers: hasSpeakers,
    single_speaker_owner: false,
    participants: hasSpeakers ? ['Raka', 'Dina'] : [],
    filtered_system_count: 0,
    line_count: daftarTeks.length,
    segments,
  };
}

describe('NLP Lokal V4 - mode monolog_webinar', () => {
  it('membedakan mode monolog_webinar dan chat_rapat secara otomatis', () => {
    const chat = buatSumber(
      ['Besok tolong kirim draft proposal.', 'Siap, saya kirim jam 10 pagi.'],
      true,
    );
    expect(deteksiModeDokumen(chat)).toBe('chat_rapat');

    const catatanPendek = buatSumber(
      ['Rapat tim produk.', 'Kirim laporan Jumat.'],
      false,
    );
    expect(deteksiModeDokumen(catatanPendek)).toBe('chat_rapat');

    const webinar = buatSumber(
      [
        'Halo teman-teman semuanya selamat siang dan terima kasih sudah bergabung pada sesi webinar hari ini. Pada sesi ini moderator akan memandu agenda pembahasan syarat kelulusan peserta, jadwal pengumpulan dokumen, serta sesi tanya jawab di akhir acara. Silakan siapkan catatan dan boleh di next slide ya teman-teman.',
        'Untuk seluruh peserta yang belum menyelesaikan modul pelatihan, tolong segera kumpulkan tugas akhir paling lambat tanggal 22 Desember 2026 melalui portal belajar masing-masing. Pastikan juga email yang digunakan adalah akun resmi agar tercatat secara berkala oleh panitia.',
      ],
      false,
    );
    expect(deteksiModeDokumen(webinar)).toBe('monolog_webinar');
  });

  it('menyaring pertanyaan retoris pendek, cek teknis MC, dan tag-question lisan', () => {
    const sumber = buatSumber(
      [
        'Halo teman-teman semuanya selamat siang di sesi webinar ini! Suara aku terdengar jelas ya? Nah kenapa? Tujuannya apa? Boleh? Next? Materi ini mudah dipahami kan gitu ya? Kalian pada tidak sabar ya? Untuk seluruh peserta wajib menyelesaikan evaluasi akhir sebelum 20 Desember 2026 ya teman-teman.',
        'Ada pertanyaan substantif nih dari peserta di kolom chat: apakah dokumen pengajuan tanda tangan harus dikirimkan dalam satu berkas PDF lengkap beserta lampirannya? Syaratnya formatnya hanya menerima PDF atau DOC dengan ukuran maksimal 10 MB melalui formulir resmi.',
      ],
      false,
    );
    const hasil = extract(sumber, {
      people: [],
      occurredAt: '2026-12-08T10:00:00+07:00',
    });
    const pertanyaan = hasil.items.filter((i) => i.kind === 'question');
    expect(pertanyaan.some((q) => q.title.trim().split(/\s+/).length <= 5)).toBe(false);
    expect(pertanyaan.some((q) => /suara aku|tidak sabar|kan gitu ya/i.test(q.title))).toBe(false);
    expect(pertanyaan.some((q) => /dokumen pengajuan tanda tangan/i.test(q.title))).toBe(true);
  });

  it('mempromosikan pengumuman/kebijakan ke note dan membersihkan narasi MC serta filler judul', () => {
    const sumber = buatSumber(
      [
        'Oke teman-teman aku izin update agenda dulu ya dan boleh di next slide. Syarat pengajuan dokumen hanya menerima format PDF atau DOC dengan ukuran maksimal 10 MB dan waktu pemrosesan paling cepat 5 hari kerja. Nah laporan nilai dikirimkan secara berkala melalui email resmi peserta.',
        'Nah jadi teman-teman, aku coba share informasi juga bahwa untuk seluruh peserta yang belum lulus modul wajib segera tuntaskan seluruh evaluasi akhir paling lambat tanggal 22 Desember 2026 agar tidak terlewat batas waktu.',
      ],
      false,
    );
    const hasil = extract(sumber, {
      people: [],
      occurredAt: '2026-12-08T10:00:00+07:00',
    });
    expect(hasil.items.some((i) => i.kind === 'note')).toBe(true);
    expect(hasil.items.some((i) => i.kind === 'task')).toBe(true);
    expect(hasil.items.some((i) => /aku izin|next slide|aku coba share/i.test(i.title))).toBe(false);
    expect(hasil.items.some((i) => i.needsCheck === false)).toBe(true);
  });

  it('mengekstrak klausa fokus tanpa filler pembuka paragraf panjang', () => {
    const kalimat =
      'Oke nah jadi teman-teman seperti biasa yang perlu kita ketahui, tolong segera kumpulkan laporan kemajuan proyek sebelum tanggal 15 Desember 2026';
    const fokus = ekstrakKlausaFokus(kalimat);
    expect(fokus.toLowerCase()).not.toMatch(/^(?:oke|nah|jadi|teman)/);
    expect(fokus.toLowerCase()).toContain('kumpulkan laporan kemajuan proyek');
  });

  it('menggabungkan pengumuman duplikat lintas segmen dan menyatukan evidence', () => {
    const buatItem = (segmentIdx: number, title: string, iso: string): ItemEkstraksi => ({
      kind: 'note',
      title,
      due: { iso, approx: false, raw: '22 Desember 2026', resolved: true },
      confidence: 0.84,
      needsCheck: false,
      tier: 'rules',
      evidence: [{ segmentIdx, start: 0, end: title.length, quote: title }],
      triggers: ['catatan:pengumuman_monolog'],
    });
    const hasil = deduplikasiItemLintasSegmen(
      [
        buatItem(1, 'Batas akhir evaluasi akhir modul tanggal 22 Desember', '2026-12-22T02:00:00.000Z'),
        buatItem(5, 'Batas akhir evaluasi modul pada 22 Desember', '2026-12-22T02:00:00.000Z'),
        buatItem(9, 'Evaluasi akhir modul batas akhirnya 22 Desember', '2026-12-22T02:00:00.000Z'),
      ],
      { aktifPaksa: true },
    );
    expect(hasil).toHaveLength(1);
    expect(hasil[0]!.evidence).toHaveLength(3);
  });

  it('menolak kata benda/sifat/perkenalan/pemenang sebagai kandidat PJ di monolog', () => {
    const sumber = buatSumber(
      [
        'Halo teman-teman selamat siang, perkenalkan nama aku Bagus dan hari ini aku ditemani oleh moderator. Selamat kepada Bintang dan Rizal sebagai pemenang lomba poster terbaik bulan ini pada sesi webinar kita.',
        'Untuk seluruh peserta yang masih punya kendala teknis, silakan segera hubungi panitia resmi melalui email dukungan sebelum tanggal 18 Desember 2026 dan pastikan lampiran tangkapan layar lengkap ya teman-teman.',
      ],
      false,
    );
    const hasil = extract(sumber, {
      people: [],
      occurredAt: '2026-12-08T10:00:00+07:00',
    });
    const pjList = hasil.items.map((i) => i.assignee?.name?.toLowerCase()).filter(Boolean);
    expect(pjList).not.toContain('bagus');
    expect(pjList).not.toContain('bintang');
    expect(pjList).not.toContain('rizal');
    expect(pjList).not.toContain('pergantian');
  });

  it('menjaga tanggal typo ASR desimal, tahun tertinggal, dan frasa hari ini tanpa marker tenggat', () => {
    const desimal = resolveDates('Silakan kumpulkan berkas sebelum tanggal 2.1 ya', {
      anchorIso: '2026-12-08T09:00:00+07:00',
    });
    expect(desimal?.resolved).toBe(false);
    expect(desimal?.needsCheck).toBe(true);

    const tahunLama = resolveDates('Batas pengisian formulir adalah 17 Januari 2020', {
      anchorIso: '2026-12-08T09:00:00+07:00',
    });
    expect(tahunLama?.needsCheck).toBe(true);
    expect(tahunLama?.confidence).toBeLessThanOrEqual(0.5);

    const validasi = validasiTanggalWajar('2020-01-17T02:00:00.000Z', '2026-12-08T09:00:00+07:00');
    expect(validasi.perluDicek).toBe(true);

    const webinarHariIni = buatSumber(
      [
        'Halo teman-teman selamat siang, pada sesi webinar siang hari ini kita akan membahas ketentuan terbaru pengumpulan dokumen akhir yang hanya menerima format PDF dengan ukuran maksimal 10 MB.',
        'Seluruh informasi ini disampaikan sebagai panduan umum peserta pada pertemuan siang hari ini dan wajib segera dicek kembali di portal resmi.',
      ],
      false,
    );
    const hasil = extract(webinarHariIni, {
      people: [],
      occurredAt: '2026-12-08T10:00:00+07:00',
    });
    expect(hasil.items.some((i) => i.due?.raw.toLowerCase().includes('hari ini'))).toBe(false);
  });

  it('menangkap verba pasif mentoring, ejaan bulan Inggris ASR, dan membuang preposisi di sebelum tanggal', () => {
    const sumber = buatSumber(
      [
        'Halo teman-teman selamat siang pada sesi webinar ini kita bahas jadwal penting peserta. Bagi kelompok yang belum melakukan konsultasi bersama pembimbing, tolong segera dijadwalkan dan dilaksanakan paling lambat 13 December 2026.',
        'Pastikan seluruh modul diselesaikan sebelum evaluasi di tanggal 22 Desember agar dapat lanjut ke tahap berikutnya.',
      ],
      false,
    );
    const hasil = extract(sumber, {
      people: [],
      occurredAt: '2026-12-08T10:00:00+07:00',
    });
    expect(hasil.items.some((i) => i.due?.iso.startsWith('2026-12-13'))).toBe(true);
    expect(hasil.items.some((i) => /\bdi\s*$/i.test(i.title))).toBe(false);
    expect(hasil.items.some((i) => /\bdi\s+(?:sebelum|yang)\b/i.test(i.title))).toBe(false);
  });
});
