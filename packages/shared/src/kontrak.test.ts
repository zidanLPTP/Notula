import { describe, expect, it } from 'vitest';
import {
  BATAS_UKURAN_AUDIO_MB,
  DAFTAR_ALIAS_KUCING,
  skemaBuatProyek,
  skemaBuatSumber,
  validasiBerkasAudio,
} from './index.js';

describe('Kontrak @notula/shared', () => {
  it('menyediakan minimal 30 alias kucing anonim', () => {
    expect(DAFTAR_ALIAS_KUCING.length).toBeGreaterThanOrEqual(30);
    expect(new Set(DAFTAR_ALIAS_KUCING).size).toBe(DAFTAR_ALIAS_KUCING.length);
  });

  it('menetapkan nilai bawaan category=lainnya dan color=batu saat buat proyek', () => {
    const hasil = skemaBuatProyek.parse({
      name: 'Skripsi KP',
      focus_summary: 'Menyusun dokumentasi dan implementasi inti.',
    });
    expect(hasil.category).toBe('lainnya');
    expect(hasil.color).toBe('batu');
  });

  it('memvalidasi batas ukuran 25 MB dan format berkas audio yang diizinkan', () => {
    expect(
      validasiBerkasAudio({ name: 'rapat.mp3', size: 1024 * 1024, type: 'audio/mpeg' }),
    ).toEqual({ valid: true });

    const kebesaran = validasiBerkasAudio({
      name: 'rapat-panjang.wav',
      size: BATAS_UKURAN_AUDIO_MB * 1024 * 1024 + 1,
      type: 'audio/wav',
    });
    expect(kebesaran.valid).toBe(false);
    if (!kebesaran.valid) {
      expect(kebesaran.kode).toBe('UKURAN_AUDIO_MELEBIHI_BATAS');
    }

    const formatSalah = validasiBerkasAudio({
      name: 'dokumen.pdf',
      size: 2048,
      type: 'application/pdf',
    });
    expect(formatSalah.valid).toBe(false);
    if (!formatSalah.valid) {
      expect(formatSalah.kode).toBe('FORMAT_AUDIO_TIDAK_DIDUKUNG');
    }
  });

  it('menetapkan nilai bawaan skemaBuatSumber dengan benar', () => {
    const hasil = skemaBuatSumber.parse({
      type: 'text',
      title: 'Rapat Mingguan',
      raw_text: 'Dina: Tolong kirim berkas besok.',
    });
    expect(hasil.retention).toBe('keep');
    expect(hasil.single_speaker_owner).toBe(false);
  });
});
