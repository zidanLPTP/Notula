import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { GalatUraiSumber, parseSource } from '../index.js';

const direktoriIni = path.dirname(fileURLToPath(import.meta.url));
const folderFixture = path.resolve(direktoriIni, '../../../../data/fixtures');

function bacaFixture(namaBerkas: string): string {
  return fs.readFileSync(path.join(folderFixture, namaBerkas), 'utf8');
}

describe('parseSource() - deteksi struktur otomatis dan ketahanan', () => {
  it('AC-01: menguraikan chat Android multibaris, menyaring baris sistem, mendeteksi nomor telepon dan urutan dd/mm', () => {
    const teks = bacaFixture('01-chat-android-multibaris.txt');
    const hasil = parseSource({ rawText: teks, type: 'text', tz: 'Asia/Jakarta' });

    expect(hasil.detected_format).toBe('chat_timestamp');
    expect(hasil.has_speakers).toBe(true);
    expect(hasil.filtered_system_count).toBe(4);
    expect(hasil.segments).toHaveLength(4);

    // Pesan multibaris Dina harus tergabung dalam 1 segmen.
    expect(hasil.segments[1]?.speaker_label).toBe('Dina');
    expect(hasil.segments[1]?.text).toContain('1. Draf bab metodologi diperbaiki');
    expect(hasil.segments[1]?.text).toContain(
      '2. Lampiran jadwal wawancara dikirim sebelum Jumat depan',
    );

    // Kontak tak tersimpan ditandai is_phone_label dan tidak masuk participants.
    expect(hasil.segments[2]?.speaker_label).toBe('+62 811-0000-0001');
    expect(hasil.segments[2]?.is_phone_label).toBe(true);
    expect(hasil.participants).toEqual(['Dina', 'Tari']);

    // 14/12/26 09.00 WIB -> 2026-12-14T02:00:00.000Z
    expect(hasil.segments[0]?.ts).toBe('2026-12-14T02:00:00.000Z');
  });

  it('menguraikan chat iOS dengan format jam AM/PM dan menyaring pesan terhapus', () => {
    const teks = bacaFixture('02-chat-ios-am-pm.txt');
    const hasil = parseSource({ rawText: teks, type: 'text', tz: 'Asia/Jakarta' });

    expect(hasil.detected_format).toBe('chat_timestamp');
    expect(hasil.has_speakers).toBe(true);
    expect(hasil.filtered_system_count).toBe(2);
    expect(hasil.segments).toHaveLength(3);
    expect(hasil.segments[1]?.text).toContain('Tolong cek kolom retensi');
    // 1:15:05 PM WIB -> 13:15:05 WIB -> 06:15:05Z
    expect(hasil.segments[2]?.ts).toBe('2026-12-15T06:15:05.000Z');
  });

  it('menguraikan transkrip .srt lengkap dengan start_ms, end_ms, dan pembicara', () => {
    const teks = bacaFixture('03-transkrip-rapat.srt');
    const hasil = parseSource({ rawText: teks, type: 'text' });

    expect(hasil.detected_format).toBe('transcript_timestamp');
    expect(hasil.has_speakers).toBe(true);
    expect(hasil.segments).toHaveLength(3);
    expect(hasil.segments[0]?.start_ms).toBe(1000);
    expect(hasil.segments[0]?.end_ms).toBe(6500);
    expect(hasil.segments[1]?.speaker_label).toBe('Budi');
    expect(hasil.segments[1]?.text).toContain('contoh percakapan fiktif dan menyiapkan skrip uji');
  });

  it('menguraikan transkrip .vtt dan mengenali tag suara <v Nama>', () => {
    const teks = bacaFixture('04-transkrip-kuliah.vtt');
    const hasil = parseSource({ rawText: teks, type: 'text' });

    expect(hasil.detected_format).toBe('transcript_timestamp');
    expect(hasil.has_speakers).toBe(true);
    expect(hasil.participants).toEqual(['Adi', 'Sari']);
    expect(hasil.segments[1]?.start_ms).toBe(9100);
    expect(hasil.segments[1]?.end_ms).toBe(16000);
    expect(hasil.segments[2]?.text).toBe('Tolong Sari perbarui halaman bantuan sebelum hari Rabu.');
  });

  it('mengenali dialog polos Nama: pesan bila konsisten >= 60% baris', () => {
    const teks = bacaFixture('05-dialog-polos.txt');
    const hasil = parseSource({ rawText: teks, type: 'text' });

    expect(hasil.detected_format).toBe('plain_dialog');
    expect(hasil.has_speakers).toBe(true);
    expect(hasil.segments).toHaveLength(5);
    expect(hasil.participants).toEqual(['Dina', 'Raka', 'Budi']);
  });

  it('menggunakan fallback aman teks bebas untuk catatan rapat tanpa pembicara (tidak mengira Catatan:/Penting: sebagai nama)', () => {
    const teks = bacaFixture('06-catatan-rapat-bebas.txt');
    const hasil = parseSource({ rawText: teks, type: 'text' });

    expect(hasil.detected_format).toBe('free_text');
    expect(hasil.has_speakers).toBe(false);
    expect(hasil.segments).toHaveLength(5);
    expect(hasil.segments.every((s) => s.speaker_label === null)).toBe(true);
  });

  it('menandai has_speakers = false untuk hasil mock STT tanpa pemisah pembicara dan meneruskan single_speaker_owner', () => {
    const teks = bacaFixture('07-mock-stt-tanpa-pembicara.srt');
    const hasil = parseSource({
      rawText: teks,
      type: 'audio',
      singleSpeakerOwner: true,
    });

    expect(hasil.detected_format).toBe('transcript_timestamp');
    expect(hasil.has_speakers).toBe(false);
    expect(hasil.single_speaker_owner).toBe(true);
    expect(hasil.segments).toHaveLength(3);
    expect(hasil.segments[0]?.start_ms).toBe(500);
  });

  it('menguraikan fixture besar 1.800 baris dengan cepat tanpa lag', () => {
    const teks = bacaFixture('08-teks-besar-uji-batas.txt');
    const mulai = performance.now();
    const hasil = parseSource({ rawText: teks, type: 'text' });
    const durasiMs = performance.now() - mulai;

    expect(hasil.detected_format).toBe('chat_timestamp');
    expect(hasil.segments).toHaveLength(1800);
    expect(durasiMs).toBeLessThan(500);
  });

  it('menolak input melebihi batas 1 MB, melebihi 10.000 baris, atau teks kosong', () => {
    expect(() => parseSource({ rawText: '   \n  ', type: 'text' })).toThrow(GalatUraiSumber);

    const melebihiUkuran = 'a'.repeat(1024 * 1024 + 10);
    expect(() => parseSource({ rawText: melebihiUkuran, type: 'text' })).toThrowError(
      /melebihi batas maksimal/,
    );

    const melebihiBaris = Array.from({ length: 10_005 }, (_, i) => `Baris ke-${i + 1}`).join('\n');
    expect(() => parseSource({ rawText: melebihiBaris, type: 'text' })).toThrowError(
      /baris melebihi batas maksimal/,
    );
  });

  it('tahan terhadap pola input berpotensi ReDoS (linear time)', () => {
    const serangan = `${'[14/12/26, 09:'.repeat(1500)} pesan\n${'A'.repeat(250_000)}:${'B'.repeat(250_000)}`;
    const mulai = performance.now();
    const hasil = parseSource({ rawText: serangan, type: 'text' });
    const durasiMs = performance.now() - mulai;

    expect(hasil.detected_format).toBe('free_text');
    expect(durasiMs).toBeLessThan(300);
  });

  it('memotong obrolan panjang berdasarkan penanda "memulai percakapan" dan "akhiri percakapan"', () => {
    const teks = [
      '14/12/26 08.00 - Budi: Basa basi pagi sebelum bahas proyek.',
      '14/12/26 08.01 - Budi: memulai percakapan',
      '14/12/26 08.05 - Dina: Tolong Raka siapkan slide demo besok.',
      '14/12/26 08.06 - Raka: Siap, aku kerjakan malam ini.',
      '14/12/26 08.10 - Budi: akhiri percakapan',
      '14/12/26 08.15 - Dina: Ini obrolan makan siang di luar topik.',
    ].join('\n');

    const hasil = parseSource({ rawText: teks, type: 'text' });
    expect(hasil.segments).toHaveLength(2);
    expect(hasil.segments[0]?.text).toContain('siapkan slide demo');
    expect(hasil.segments[1]?.text).toContain('kerjakan malam ini');
  });
});
