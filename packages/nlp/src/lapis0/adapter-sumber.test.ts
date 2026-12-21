import { describe, expect, it } from 'vitest';
import { normalisasiSapaanPj } from './adapter-sumber.js';
import { extract } from './ekstrak.js';
import { parseSource } from '../pengurai/urai-sumber.js';
import { resolveDates } from './tanggal.js';

const ANCHOR = '2026-12-21T09:00:00+07:00';

describe('adapter-sumber dan guard lintas sumber', () => {
  it('membersihkan prefix timestamp Zoom dari label pembicara', () => {
    const teks = [
      '[00:00:12] Budi Santoso: Tolong cek bug login sampai Rabu ya.',
      '[00:00:35] Andi Pratama: Siap, nanti saya cek semua skenario.',
    ].join('\n');
    const parsed = parseSource({ rawText: teks, type: 'text', occurredAt: ANCHOR });
    const res = extract(parsed, { people: [], occurredAt: ANCHOR });
    expect(res.items.some((i) => /\[00:/.test(i.assignee?.name ?? ''))).toBe(false);
    expect(res.items.some((i) => /Andi Pratama/i.test(i.assignee?.name ?? ''))).toBe(true);
  });

  it('memparse tabel Markdown dan melewati baris berstatus Selesai', () => {
    const teks = [
      '| No | Tugas | PIC | Deadline | Status | Catatan |',
      '| --- | --- | --- | --- | --- | --- |',
      '| 1 | Revisi proposal | Sinta | 24 Des 2026 | On progress | bagian anggaran |',
      '| 2 | Rapat vendor | Rudi | 18 Des 2026 | Selesai | beres |',
      '| 3 | Pelatihan staf | Nanda | 15 Jan 2027 | Belum mulai | materi siap |',
    ].join('\n');
    const parsed = parseSource({ rawText: teks, type: 'text', occurredAt: ANCHOR });
    const res = extract(parsed, { people: [], occurredAt: ANCHOR });
    expect(res.items.some((i) => /rapat vendor/i.test(i.title))).toBe(false);
    expect(res.items.some((i) => i.title.includes('|'))).toBe(false);
    expect(res.items.some((i) => i.assignee?.name === 'Sinta' && i.due?.iso.startsWith('2026-12-24'))).toBe(true);
    expect(res.items.some((i) => i.assignee?.name === 'Nanda' && i.due?.iso.startsWith('2027-01-15'))).toBe(true);
  });

  it('mengenali heading notulen manual, Action Items tanpa tolong, dan TBD sebagai note', () => {
    const teks = [
      'A. Keputusan',
      '- Jadwal acara ditetapkan 30 Jan 2027',
      '- Dokumentasi TBD menunggu penawaran studio',
      'B. Action Items',
      '- Raka - kirim draft undangan paling lambat 28 Des 2026',
      '- Dina: kumpulkan data peserta',
    ].join('\n');
    const parsed = parseSource({ rawText: teks, type: 'text', occurredAt: ANCHOR });
    const res = extract(parsed, { people: [], occurredAt: ANCHOR });
    expect(res.items.some((i) => i.kind === 'decision' && /30 jan/i.test(i.title))).toBe(true);
    expect(res.items.some((i) => i.kind === 'note' && /tbd/i.test(i.title))).toBe(true);
    expect(res.items.some((i) => i.kind === 'task' && i.assignee?.name === 'Raka')).toBe(true);
    expect(res.items.some((i) => i.kind === 'task' && i.assignee?.name === 'Dina')).toBe(true);
  });

  it('mengisolasi header email, tanda tangan, dan forward berantai', () => {
    const teks = [
      'From: Pengirim Contoh <pengirim@contoh.id>',
      'Sent: Friday, December 18, 2026 09:00',
      'Cc: Penerima Salinan <cc@contoh.id>',
      'Subject: Persiapan Evaluasi',
      'Mohon arahan terkait persiapan evaluasi.',
      '-----Original Message-----',
      'Tolong siapkan berkas evaluasi paling lambat 29 Desember 2026.',
      'Hormat kami,',
      'Nama Penandatangan',
      'Email: contoh@kampus.ac.id',
    ].join('\n');
    const parsed = parseSource({ rawText: teks, type: 'text', occurredAt: ANCHOR });
    const res = extract(parsed, { people: [], occurredAt: ANCHOR });
    expect(res.items.some((i) => /^(?:from|sent|cc|subject):/i.test(i.title))).toBe(false);
    expect(res.items.some((i) => /penandatangan|pengirim/i.test(i.assignee?.name ?? ''))).toBe(false);
    expect(res.items.some((i) => i.due?.iso.startsWith('2026-12-29'))).toBe(true);
  });

  it('mengenali format Discord multi-baris tanpa titik dua', () => {
    const teks = [
      'Hana',
      'Tolong booking lapangan buat besok ya.',
      'Bagas',
      'Siap, nanti aku kumpulin patungan besok.',
      'Dito',
      'Gas ikut besok malam.',
    ].join('\n');
    const parsed = parseSource({ rawText: teks, type: 'text', occurredAt: ANCHOR });
    const res = extract(parsed, { people: [], occurredAt: ANCHOR });
    expect(res.items.some((i) => i.kind === 'task' && i.assignee?.name === 'Bagas')).toBe(true);
  });

  it('menyamakan variasi sapaan nama PJ', () => {
    expect(normalisasiSapaanPj('Pak Hendra')).toBe(normalisasiSapaanPj('Hendra'));
    expect(normalisasiSapaanPj('Mbak Ani')).toBe(normalisasiSapaanPj('Ani'));
  });

  it('mendukung code-switching kerja ID-EN dan menolak cerita lampau serta ucapan selamat', () => {
    const chat = [
      'Mira: PR gue udah up, tolong di-review ASAP.',
      'Reza: Nanti gue review abis lunch.',
      'Kevin: Gue push Figma sebelum EOD besok.',
    ].join('\n');
    const resChat = extract(parseSource({ rawText: chat, type: 'text', occurredAt: ANCHOR }), {
      people: [],
      occurredAt: ANCHOR,
    });
    expect(resChat.items.some((i) => i.kind === 'task' && /review/i.test(i.title))).toBe(true);
    expect(resChat.items.some((i) => i.kind === 'task' && /push figma/i.test(i.title))).toBe(true);

    const negatif = [
      'Barakallah buat yang ulang tahun, semoga panjang umur dan sehat selalu.',
      'Waktu kecil aku selalu disuruh ibu untuk beresin kamar.',
      'Keputusan rapat, biaya kegiatan naik mulai bulan depan.',
    ].join('\n');
    const resNeg = extract(parseSource({ rawText: negatif, type: 'text', occurredAt: ANCHOR }), {
      people: [],
      occurredAt: ANCHOR,
    });
    expect(resNeg.items.some((i) => /barakallah/i.test(`${i.title} ${i.assignee?.name ?? ''}`))).toBe(false);
    expect(resNeg.items.some((i) => /waktu kecil|disuruh ibu/i.test(i.title))).toBe(false);
    expect(resNeg.items.some((i) => i.kind === 'decision' && /biaya kegiatan/i.test(i.title))).toBe(true);
  });

  it('menolak durasi lampau dan minggu ke-n bulan serta memprioritaskan pengirim pada bareng <Nama>', () => {
    expect(resolveDates('Siapkan data dua minggu terakhir untuk evaluasi', { anchorIso: ANCHOR })).toBeNull();
    const mingguKedua = resolveDates('Rapat berikutnya minggu kedua Januari', { anchorIso: ANCHOR });
    expect(mingguKedua?.resolved).toBe(false);
    expect(mingguKedua?.needsCheck).toBe(true);

    const rentang = resolveDates('Pendaftaran dibuka 4-15 Jan 2027', { anchorIso: ANCHOR });
    expect(rentang?.date).toBe('2027-01-15');
    expect(rentang?.needsCheck).toBe(true);

    const bareng = [
      'Raka: Siapa yang pasang spanduk hari ini?',
      'Dina: Udah dateng, nanti aku pasang spanduk bareng Bima hari ini.',
    ].join('\n');
    const resBareng = extract(parseSource({ rawText: bareng, type: 'text', occurredAt: ANCHOR }), {
      people: [],
      occurredAt: ANCHOR,
    });
    expect(resBareng.items.some((i) => i.assignee?.name === 'Dina')).toBe(true);
  });
});
