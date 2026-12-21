import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildTitle, extract, parseSource } from '../index.js';

const direktoriIni = path.dirname(fileURLToPath(import.meta.url));
const folderFixture = path.resolve(direktoriIni, '../../../../data/fixtures');

function bacaFixture(nama: string): string {
  return fs.readFileSync(path.join(folderFixture, nama), 'utf8');
}

describe('extract() Lapis 0 - penanda, possiblyAnswered, judul, fixture, & anti-ReDoS', () => {
  it('hanya mengekstrak note bila ada penanda eksplisit (catatan:/info:/nb:/FYI:/penting:)', () => {
    const teks = [
      '14/12/26 09.00 - Tari: Catatan: ruangan pindah ke Lab RPL lantai 2.',
      '14/12/26 09.01 - Tari: Cuaca hari ini cukup cerah.',
      '14/12/26 09.02 - Budi: Penting: semua berkas dikumpulkan lewat tautan resmi.',
    ].join('\n');

    const parsed = parseSource({ rawText: teks, type: 'text' });
    const hasil = extract(parsed, { people: [] });

    const catatan = hasil.items.filter((i) => i.kind === 'note');
    expect(catatan).toHaveLength(2);
    expect(catatan[0]?.title).toContain('Ruangan pindah ke Lab RPL lantai 2');
    expect(hasil.items.some((i) => i.title.toLowerCase().includes('cuaca'))).toBe(false);
  });

  it('melacak possiblyAnswered secara operasional untuk pertanyaan yang dijawab pembicara B <= 15 menit', () => {
    const teksTerjawab = [
      '14/12/26 09.00 - Adi: Kapan laporan rancangan dikumpulkan?',
      '14/12/26 09.05 - Sari: Kita kumpulkan Jumat depan pukul 14.00 ya.',
      '14/12/26 10.00 - Adi: Siapa yang memegang kunci ruangan?',
      '14/12/26 10.30 - Sari: Budi yang pegang.',
    ].join('\n');

    const parsed = parseSource({ rawText: teksTerjawab, type: 'text' });
    const hasil = extract(parsed, { people: [] });
    const pertanyaan = hasil.items.filter((i) => i.kind === 'question');

    expect(pertanyaan).toHaveLength(2);
    expect(pertanyaan[0]?.possiblyAnswered).toBe(true);
    // Pertanyaan ke-2 berjarak 30 menit (> 15 menit) -> tetap false
    expect(pertanyaan[1]?.possiblyAnswered).toBe(false);
  });

  it('mematikan possiblyAnswered ketika hasSpeakers=false', () => {
    const audioTanpaPembicara = [
      '1',
      '00:00:01,000 --> 00:00:04,000',
      'Kapan jadwal demo dilaksanakan?',
      '',
      '2',
      '00:00:05,000 --> 00:00:09,000',
      'Ya besok pagi.',
    ].join('\n');

    const parsed = parseSource({ rawText: audioTanpaPembicara, type: 'audio' });
    const hasil = extract(parsed, { people: [] });
    const pertanyaan = hasil.items.filter((i) => i.kind === 'question');

    expect(pertanyaan).toHaveLength(1);
    expect(pertanyaan[0]?.possiblyAnswered).toBe(false);
  });

  it('buildTitle membuang sopan santun, tanggal, pengisi, membatasi <= 80 karakter, dan memiliki fallback', () => {
    const judul = buildTitle({
      kalimatAsli: 'tolong kirim laporan keuangan ke Bu Rina paling lambat Jumat depan ya',
      kind: 'task',
      dueRaw: 'Jumat depan',
    });
    expect(judul).toBe('Kirim laporan keuangan ke Bu Rina');
    expect(judul.length).toBeLessThanOrEqual(80);

    const judulPendek = buildTitle({ kalimatAsli: 'tolong cek', kind: 'task' });
    expect(judulPendek.length).toBeGreaterThanOrEqual(5);
  });

  it('menghasilkan usulan status (done, postpone, drop) terpisah dari item', () => {
    const parsed = parseSource({
      rawText: [
        '14/12/26 09.00 - Budi: Draft bab metodologi sudah selesai.',
        '14/12/26 09.05 - Dina: Rapat evaluasi diundur ke 20 Desember jam 10.',
        '14/12/26 09.10 - Tari: Pembelian spanduk batal.',
      ].join('\n'),
      type: 'text',
    });

    const hasil = extract(parsed, { people: [] });
    expect(hasil.statusProposals.map((p) => p.type)).toEqual(['done', 'postpone', 'drop']);
    expect(hasil.statusProposals[1]?.newDue).toBeDefined();
  });

  it('mengekstrak item lengkap beserta bukti kutipan <= 200 karakter pada seluruh fixture 01–07', () => {
    const daftarFixture = [
      '01-chat-android-multibaris.txt',
      '02-chat-ios-am-pm.txt',
      '03-transkrip-rapat.srt',
      '04-transkrip-kuliah.vtt',
      '05-dialog-polos.txt',
      '06-catatan-rapat-bebas.txt',
      '07-mock-stt-tanpa-pembicara.srt',
    ];

    for (const nama of daftarFixture) {
      const parsed = parseSource({
        rawText: bacaFixture(nama),
        type: nama.includes('mock-stt') ? 'audio' : 'text',
      });
      const hasil = extract(parsed, {
        people: [],
        anchorFallbackIso: '2026-12-14T09:00:00+07:00',
      });

      expect(hasil.items.length).toBeGreaterThan(0);
      for (const item of hasil.items) {
        expect(item.tier).toBe('rules');
        expect(item.title.length).toBeGreaterThan(0);
        expect(item.title.length).toBeLessThanOrEqual(80);
        expect(item.evidence.length).toBeGreaterThan(0);
        expect(item.evidence[0]!.quote.length).toBeLessThanOrEqual(200);
        expect(item.triggers.length).toBeGreaterThan(0);
      }
    }
  });

  it('mengekstrak fixture 1.800 baris dan input patologis ~1 MB dengan cepat (anti-ReDoS)', () => {
    const besar = parseSource({
      rawText: bacaFixture('08-teks-besar-uji-batas.txt'),
      type: 'text',
    });
    const hasilBesar = extract(besar, { people: [] });
    expect(hasilBesar.stats.segments).toBe(1800);
    expect(hasilBesar.stats.ms).toBeLessThan(1500);

    // Input patologis panjang (~950 KB)
    const patologis = Array.from(
      { length: 2000 },
      (_, idx) => `Tolong cek bagian ${'aaaa '.repeat(45)} ke-${idx + 1} besok.`,
    ).join('\n');
    const parsedPatologis = parseSource({ rawText: patologis, type: 'text' });
    const hasilPatologis = extract(parsedPatologis, { people: [] });
    expect(hasilPatologis.stats.ms).toBeLessThan(2000);
  });

  it('menangani pengaman tanggal (Bab 1-3, Selasa minggu depan, setengah 3 sore, masa lalu), klasifikasi, PJ subjek/objek, split bubble, dan kalimat majemuk (V2)', () => {
    const teksV2 = [
      '14/12/26 09.00 - Sinta: Oh iya guys, tolong rapikan ringkasan Bab 1-3 sebelum Selasa minggu depan setengah 3 sore.',
      '14/12/26 09.01 - Sinta: bagian daftar pustaka juga ya.',
      '14/12/26 09.03 - Dani: Ntar gw tanyain ke Bu Ratna soal jadwal revisi.',
      '14/12/26 09.05 - Dani: tp gw kelarin besok jam 15.00',
      '14/12/26 09.07 - Sinta: Sekadar info, ruang rapat pindah ke lantai 3.',
      '14/12/26 09.08 - Dani: Deal, jadwal demo diundur jadi awal bulan depan.',
      '14/12/26 09.09 - Sinta: Berkas kemarin sudah aku kirim ya, aman ya.',
      '14/12/26 09.10 - Dani: Siapa sih yg ga kesel nunggu lama???',
      '14/12/26 09.11 - Sinta: Kalo menang lotre nanti aku traktir semuanya haha.',
      '14/12/26 09.12 - Dani: @dito please double check slide deck sebelum akhir bulan ini, dan kita sepakat pakai templat baru.',
    ].join('\n');

    const parsed = parseSource({
      rawText: teksV2,
      type: 'text',
      occurredAt: '2026-12-14T09:00:00+07:00',
    });
    const hasil = extract(parsed, {
      people: [
        { id: 'p-dito', displayName: 'Dito', aliases: [] },
        { id: 'p-sinta', displayName: 'Sinta', aliases: [] },
      ],
      occurredAt: '2026-12-14T09:00:00+07:00',
      tz: 'Asia/Jakarta',
    });

    // 1. Bab 1-3 tidak menjadi tanggal 1 Maret; Selasa minggu depan (22 Des) + setengah 3 sore (14:30) + split bubble
    const tugasBab = hasil.items.find((it) => it.title.includes('Bab 1-3'));
    expect(tugasBab).toBeDefined();
    expect(tugasBab?.kind).toBe('task');
    expect(tugasBab?.due?.iso).toContain('2026-12-22');
    expect(tugasBab?.due?.iso).toContain('07:30:00'); // 14:30 WIB = 07:30 UTC
    expect(tugasBab?.title.toLowerCase()).not.toMatch(/^oh iya/);

    // 2. Subjek orang pertama (gw -> Dani) menang atas objek preposisi ("ke Bu Ratna"), + lanjutan tenggat
    const tugasTanya = hasil.items.find((it) => it.title.toLowerCase().includes('bu ratna'));
    expect(tugasTanya).toBeDefined();
    expect(tugasTanya?.assignee?.name).toBe('Dani');
    expect(tugasTanya?.due?.iso).toContain('2026-12-15');

    // 3. Sekadar info -> note; Deal/diundur jadi -> decision (awal bulan depan = 2027-01-01)
    expect(hasil.items.some((it) => it.kind === 'note' && it.title.includes('lantai 3'))).toBe(true);
    const keputusanDemo = hasil.items.find(
      (it) => it.kind === 'decision' && it.title.toLowerCase().includes('demo'),
    );
    expect(keputusanDemo).toBeDefined();
    expect(keputusanDemo?.due?.iso).toContain('2027-01-01');

    // 4. Lampau ("sudah aku kirim", "aman ya") tidak jadi task baru, pertanyaan retoris ditekan
    expect(hasil.items.some((it) => it.kind === 'task' && it.title.toLowerCase().includes('kemarin'))).toBe(false);
    expect(hasil.items.some((it) => it.kind === 'question' && it.title.toLowerCase().includes('kesel'))).toBe(false);

    // 5. Candaan kondisional ditandai needsCheck = true
    const candaan = hasil.items.find((it) => it.title.toLowerCase().includes('lotre'));
    if (candaan) {
      expect(candaan.needsCheck).toBe(true);
    }

    // 6. Kalimat majemuk terpecah menjadi task (@dito -> Dito, akhir bulan ini = 2026-12-31) + decision
    const tugasDito = hasil.items.find((it) => it.title.toLowerCase().includes('slide deck'));
    expect(tugasDito?.kind).toBe('task');
    expect(tugasDito?.assignee?.name).toBe('Dito');
    expect(tugasDito?.due?.iso).toContain('2026-12-31');
    expect(
      hasil.items.some((it) => it.kind === 'decision' && it.title.toLowerCase().includes('templat')),
    ).toBe(true);
  });

  it('mencegah email jadi @mention, rentang RT 02-03/kelas 1-4 jadi tanggal, kata peran ke bendahara jadi PJ, gabisa jadi tugas, dan membersihkan ujung judul', () => {
    const teks = [
      '10/08/26 09.00 - Dewi: Tolong kirim berkas ke panitia@domain.id sebelum Kamis jam 10.',
      '10/08/26 09.01 - Andi: Tolong cek daftar peserta kelas 1-4 dan RT 02-03 besok.',
      '10/08/26 09.02 - Sari: Tolong kumpulkan iuran ke bendahara paling telat hari Jumat.',
      '10/08/26 09.03 - Budi: Aku gabisa hadir besok karena ada kuliah.',
      '10/08/26 09.04 - Dewi: Nih, lanjut 2 hal sekalian: rapikan arsip kantor tgl 14/08.',
    ].join('\n');

    const parsed = parseSource({
      rawText: teks,
      type: 'text',
      occurredAt: '2026-08-10T09:00:00+07:00',
    });
    const hasil = extract(parsed, {
      people: [],
      occurredAt: '2026-08-10T09:00:00+07:00',
      tz: 'Asia/Jakarta',
    });

    // 1. Email panitia@domain.id tidak boleh menjadi PJ Domain.id
    const tugasEmail = hasil.items.find((it) => it.title.toLowerCase().includes('panitia@domain.id'));
    expect(tugasEmail).toBeDefined();
    expect(tugasEmail?.assignee?.name ?? '').not.toMatch(/domain\.id/i);

    // 2. Rentang kelas 1-4 & RT 02-03 tidak boleh jadi tanggal 2027-04-01 / 2027-03-02, harus tetap ikut di judul & pakai "besok" (2026-08-11)
    const tugasRentang = hasil.items.find((it) => it.title.includes('kelas 1-4'));
    expect(tugasRentang).toBeDefined();
    expect(tugasRentang?.title).toContain('RT 02-03');
    expect(tugasRentang?.due?.iso).toContain('2026-08-11');

    // 3. "ke bendahara" tidak mengangkat Bendahara jadi PJ, dan "paling telat hari" bersih dari ujung judul
    const tugasIuran = hasil.items.find((it) => it.title.toLowerCase().includes('bendahara'));
    expect(tugasIuran).toBeDefined();
    expect(tugasIuran?.assignee).toBeUndefined();
    expect(tugasIuran?.title.toLowerCase()).not.toMatch(/\b(?:hari|paling\s+telat)\s*$/);

    // 4. "Aku gabisa hadir besok" tidak menjadi tugas baru
    expect(hasil.items.some((it) => it.title.toLowerCase().includes('gabisa'))).toBe(false);

    // 5. "Nih, lanjut 2 hal sekalian:" dan trailing "tgl" terbersihkan dari judul
    const tugasArsip = hasil.items.find((it) => it.title.toLowerCase().includes('arsip'));
    expect(tugasArsip).toBeDefined();
    expect(tugasArsip?.title.toLowerCase()).not.toMatch(/^(?:nih|lanjut)/);
    expect(tugasArsip?.title.toLowerCase()).not.toMatch(/\btgl\s*$/);
  });

  it('menolak sapaan kehormatan tunggal sebagai PJ tanpa memblokir nama lengkap bergelar', () => {
    const teks = [
      '18/12/26 09.00 - Pak Nanda: Nanti saya cek jadwalnya minggu depan.',
      '18/12/26 09.02 - Rina: Siap Pak, nanti saya kirim revisinya besok.',
      '18/12/26 09.05 - Andi: Kalau sempat saya cek lampirannya ya Bu, tapi belum janji.',
    ].join('\n');

    const parsed = parseSource({
      rawText: teks,
      type: 'text',
      occurredAt: '2026-12-18T09:00:00+07:00',
    });
    const hasil = extract(parsed, {
      people: [{ id: 'p-nanda', displayName: 'Pak Nanda', aliases: [] }],
      occurredAt: '2026-12-18T09:00:00+07:00',
      tz: 'Asia/Jakarta',
    });

    const tugasNanda = hasil.items.find((it) => it.title.toLowerCase().includes('jadwalnya'));
    expect(tugasNanda).toBeDefined();
    expect(tugasNanda?.assignee?.name).toBe('Pak Nanda');
    expect(tugasNanda?.assignee?.personId).toBe('p-nanda');

    const tugasRina = hasil.items.find((it) => it.title.toLowerCase().includes('revisinya'));
    expect(tugasRina).toBeDefined();
    expect(tugasRina?.assignee?.name).toBe('Rina');

    const tugasAndi = hasil.items.find((it) => it.title.toLowerCase().includes('lampirannya'));
    expect(tugasAndi).toBeDefined();
    expect(tugasAndi?.assignee?.name).toBe('Andi');
  });

  it('menggabungkan bubble pendek sejenis tanpa melewati penutup, beda pengirim, jeda lama, atau artefak WA', () => {
    const teks = [
      '20/12/26 19.00 - Dimas: Besok aku siapkan',
      '20/12/26 19.00 - Dimas: draf modul pengujian skenario 1-4',
      '20/12/26 19.01 - Dimas: terus kirim ke koordinator jam 16.00 WIB.',
      '20/12/26 19.02 - Sari: Pesan ini telah dihapus.',
      '20/12/26 19.02 - Sari: Pastikan urutan nama anggota di sampul konsisten.',
      '20/12/26 19.03 - Sari: Selamat malam semuanya!',
      '20/12/26 19.10 - Dimas: Besok aku cek lagi lampiran akhir.',
    ].join('\n');

    const parsed = parseSource({
      rawText: teks,
      type: 'text',
      occurredAt: '2026-12-20T19:00:00+07:00',
    });
    const hasil = extract(parsed, {
      people: [],
      occurredAt: '2026-12-20T19:00:00+07:00',
      tz: 'Asia/Jakarta',
    });

    const tugasGabung = hasil.items.find((it) => it.title.toLowerCase().includes('modul pengujian'));
    expect(tugasGabung).toBeDefined();
    expect(tugasGabung?.evidence.length).toBeGreaterThanOrEqual(2);
    expect(tugasGabung?.description).toBeDefined();

    // Pesan dengan salam penutup tidak boleh ikut menempel ke item sebelumnya
    const itemSampul = hasil.items.find((it) => it.title.toLowerCase().includes('sampul'));
    if (itemSampul) {
      expect(itemSampul.title.toLowerCase()).not.toContain('selamat malam');
      expect(itemSampul.evidence.every((e) => e.segmentIdx !== 6)).toBe(true);
    }
  });

  it('menyaring sapaan rapat, candaan hipotetis, imbauan umum tanpa PJ, dan membersihkan judul serta deskripsi', () => {
    const teks = [
      '20/12/26 19.00 - Ardi: Malam guys, sudah pada kumpul semua?',
      '20/12/26 19.01 - Bela: Kalau besok aku menang giveaway laptop aku traktir semua wkwk.',
      '20/12/26 19.02 - Ardi: Jangan pernah bagikan kata sandi di grup ini.',
      '20/12/26 19.03 - Bela: Ini kontak vendor cetak: Pak Doni di +62 812-3333-4444 atau vendor@contoh.id.',
      '20/12/26 19.04 - Ardi: Aman Bela tidak apa-apa, biar aku yang kirim laporan besok jam setengah 2 siang.',
    ].join('\n');

    const parsed = parseSource({
      rawText: teks,
      type: 'text',
      occurredAt: '2026-12-20T19:00:00+07:00',
    });
    const hasil = extract(parsed, {
      people: [],
      occurredAt: '2026-12-20T19:00:00+07:00',
      tz: 'Asia/Jakarta',
    });

    // Sapaan rapat & candaan hipotetis & kontak pasif tidak boleh lolos
    expect(hasil.items.some((it) => it.title.toLowerCase().includes('kumpul'))).toBe(false);
    expect(hasil.items.some((it) => it.title.toLowerCase().includes('giveaway'))).toBe(false);
    expect(hasil.items.some((it) => (it.assignee?.name ?? '').toLowerCase().includes('doni'))).toBe(
      false,
    );

    // Imbauan umum menjadi note tanpa PJ
    const catatanSandi = hasil.items.find((it) => it.title.toLowerCase().includes('kata sandi'));
    expect(catatanSandi).toBeDefined();
    expect(catatanSandi?.kind).toBe('note');
    expect(catatanSandi?.assignee).toBeUndefined();

    // Judul dibersihkan dari prefiks basa-basi & setengah 2 siang = 13:30 WIB (06:30 UTC)
    const tugasLaporan = hasil.items.find((it) => it.title.toLowerCase().includes('kirim laporan'));
    expect(tugasLaporan).toBeDefined();
    expect(tugasLaporan?.title.toLowerCase()).not.toMatch(/^aman\s+bela/);
    expect(tugasLaporan?.due?.iso).toBe('2026-12-21T06:30:00.000Z');
  });

  it('menyamarkan email sebagai PJ, memisahkan kontak pasif, membersihkan prefiks note, dan menolak tempelan salam penutup', () => {
    const teks = [
      '20/12/26 19.00 - Raka: Kirim berkas pendaftaran ke panitia.utama@contoh.ac.id serta cc bu.sari@contoh.id besok jam 10.',
      '20/12/26 19.01 - Dewi: Ini kontak vendor cetak: Pak Hadi di +62 813-5555-6666 untuk kirim berkas.',
      '20/12/26 19.02 - Raka: Catatan penting ya: selalu simpan cadangan berkas sebelum unggah.',
      '20/12/26 19.03 - Dewi: Pastikan urutan nama panitia di sampul konsisten.',
      '20/12/26 19.04 - Raka: Sama-sama, selamat malam semua!',
    ].join('\n');

    const parsed = parseSource({
      rawText: teks,
      type: 'text',
      occurredAt: '2026-12-20T19:00:00+07:00',
    });
    const hasil = extract(parsed, {
      people: [],
      occurredAt: '2026-12-20T19:00:00+07:00',
      tz: 'Asia/Jakarta',
    });

    const tugasKirim = hasil.items.find((it) => it.title.toLowerCase().includes('berkas pendaftaran'));
    expect(tugasKirim).toBeDefined();
    expect((tugasKirim?.assignee?.name ?? '').toLowerCase()).not.toContain('sari');

    const itemKontak = hasil.items.find((it) => it.title.toLowerCase().includes('vendor cetak'));
    expect(itemKontak?.kind).toBe('note');
    expect(itemKontak?.assignee).toBeUndefined();

    const itemCatatan = hasil.items.find((it) => it.title.toLowerCase().includes('cadangan berkas'));
    expect(itemCatatan?.kind).toBe('note');
    expect(itemCatatan?.title.toLowerCase()).not.toMatch(/^(?:ya|lagi|juga)[:,\s]/);

    const itemSampul = hasil.items.find((it) => it.title.toLowerCase().includes('sampul'));
    expect(itemSampul?.due).toBeUndefined();
    expect(itemSampul?.evidence.every((e) => e.segmentIdx !== 5)).toBe(true);
  });

  it('menandai possiblyAnswered pada pertanyaan terjawab dan membiarkan pertanyaan terbuka tanpa false positive', () => {
    const teks = [
      '20/12/26 19.00 - Nisa: Untuk halaman daftar nanti cukup 10 item atau 20 item per halaman?',
      '20/12/26 19.01 - Bima: Kita kunci di 15 item per halaman saja supaya simetris.',
      '20/12/26 19.02 - Nisa: Sesi tanya jawab seminar nanti digabung atau dipisah?',
      '20/12/26 19.03 - Bima: Belum ada kepastian, tunggu info resmi dari panitia.',
      '20/12/26 19.04 - Nisa: Siapa yang pegang formulir survei minggu ini?',
      '20/12/26 19.05 - Bima: Oke nanti aku lihat dulu.',
      '20/12/26 19.06 - Tari: Biar aku yang pegang formulir survei sampai Jumat.',
    ].join('\n');

    const parsed = parseSource({
      rawText: teks,
      type: 'text',
      occurredAt: '2026-12-20T19:00:00+07:00',
    });
    const hasil = extract(parsed, {
      people: [],
      occurredAt: '2026-12-20T19:00:00+07:00',
      tz: 'Asia/Jakarta',
    });

    const qDaftar = hasil.items.find((it) => it.kind === 'question' && it.title.toLowerCase().includes('halaman daftar'));
    expect(qDaftar?.possiblyAnswered).toBe(true);

    const qSeminar = hasil.items.find((it) => it.kind === 'question' && it.title.toLowerCase().includes('tanya jawab'));
    expect(qSeminar?.possiblyAnswered).toBe(false);

    const qSurvei = hasil.items.find((it) => it.kind === 'question' && it.title.toLowerCase().includes('formulir survei'));
    expect(qSurvei?.possiblyAnswered).toBe(true);
  });

  it('menandai ralat lintas pesan secara non-destructive tanpa menimpa tugas berbeda', () => {
    const teks = [
      '20/12/26 19.00 - Andi: Kita sepakati jadwal rapat evaluasi hari Selasa 22 Des jam 10.',
      '20/12/26 19.02 - Andi: Eh ralat, jadwal rapat evaluasi digeser jadi Rabu 23 Des jam setengah 2 siang.',
      '20/12/26 19.05 - Dina: Aku kerjakan halaman beranda web besok pagi.',
      '20/12/26 19.06 - Dina: Aku kerjakan halaman laporan keuangan akhir bulan.',
    ].join('\n');

    const parsed = parseSource({
      rawText: teks,
      type: 'text',
      occurredAt: '2026-12-20T19:00:00+07:00',
    });
    const hasil = extract(parsed, {
      people: [],
      occurredAt: '2026-12-20T19:00:00+07:00',
      tz: 'Asia/Jakarta',
    });

    const decLama = hasil.items.find((it) => it.evidence[0]?.segmentIdx === 1);
    const decBaru = hasil.items.find((it) => it.evidence[0]?.segmentIdx === 2);
    expect(decLama).toBeDefined();
    expect(decBaru).toBeDefined();
    expect(decLama?.supersededBySegmentIdx).toBe(2);
    expect(decLama?.description).toContain('[Diralat oleh pesan berikutnya:');
    expect(decBaru?.description).toContain('[Ralat dari sebelumnya]');
    expect(decBaru?.due?.iso).toBe('2026-12-23T06:30:00.000Z');

    const tugasBeranda = hasil.items.find((it) => it.title.toLowerCase().includes('beranda'));
    const tugasKeuangan = hasil.items.find((it) => it.title.toLowerCase().includes('keuangan'));
    expect(tugasBeranda?.supersededBySegmentIdx).toBeUndefined();
    expect(tugasKeuangan?.supersededBySegmentIdx).toBeUndefined();
  });

  it('tidak menganggap kata benda revisi proposal atau kata keputusan umum sebagai ralat lintas item', () => {
    const teks = [
      '20/12/26 19.00 - Rini: Keputusan cakupan aplikasi kita kunci pada fitur inti dan dasbor.',
      '20/12/26 19.01 - Bayu: Kirim surat izin observasi dan contoh berkas ke mitra besok pagi.',
      '20/12/26 19.02 - Rini: Kirim revisi proposal dan contoh tautan progres paling lambat awal bulan depan.',
      '20/12/26 19.03 - Bayu: Sepakat, ralat keputusan batas halaman dasbor kita ganti jadi 15 item.',
    ].join('\n');

    const parsed = parseSource({
      rawText: teks,
      type: 'text',
      occurredAt: '2026-12-20T19:00:00+07:00',
    });
    const hasil = extract(parsed, {
      people: [],
      occurredAt: '2026-12-20T19:00:00+07:00',
      tz: 'Asia/Jakarta',
    });

    const itemCakupan = hasil.items.find((it) => it.title.toLowerCase().includes('cakupan'));
    const itemSurat = hasil.items.find((it) => it.title.toLowerCase().includes('surat izin'));
    const itemProposal = hasil.items.find((it) => it.title.toLowerCase().includes('proposal'));
    expect(itemCakupan?.supersededBySegmentIdx).toBeUndefined();
    expect(itemSurat?.supersededBySegmentIdx).toBeUndefined();
    expect(itemProposal?.supersededBySegmentIdx).toBeUndefined();
  });

  it('menjaga pertanyaan pilihan terbuka tetap question dan memprioritaskan tanggal tujuan pada ralat jadwal', () => {
    const teks = [
      '20/12/26 19.00 - Nadia: Untuk hosting akhir kita pakai server kampus atau layanan luar aja?',
      '20/12/26 19.01 - Raka: Deal, kita pakai server kampus saja.',
      '20/12/26 19.02 - Nadia: Update jadwal uji lapangan: awalnya Sabtu 26 Des pagi, tapi digeser ke Selasa 29 Des jam setengah 10 pagi.',
      '20/12/26 19.03 - Raka: Ralat batas kirim berkas, bukan tanggal 10 tapi tanggal 14 Januari 2027.',
    ].join('\n');

    const parsed = parseSource({
      rawText: teks,
      type: 'text',
      occurredAt: '2026-12-20T19:00:00+07:00',
    });
    const hasil = extract(parsed, {
      people: [],
      occurredAt: '2026-12-20T19:00:00+07:00',
      tz: 'Asia/Jakarta',
    });

    const qHosting = hasil.items.find((it) => it.evidence[0]?.segmentIdx === 1);
    expect(qHosting?.kind).toBe('question');

    const decHosting = hasil.items.find((it) => it.evidence[0]?.segmentIdx === 2);
    expect(decHosting?.kind).toBe('decision');

    const decUji = hasil.items.find((it) => it.evidence[0]?.segmentIdx === 3);
    expect(decUji?.kind).toBe('decision');
    expect(decUji?.due?.iso).toBe('2026-12-29T02:30:00.000Z');

    const decBerkas = hasil.items.find((it) => it.evidence[0]?.segmentIdx === 4);
    expect(decBerkas?.kind).toBe('decision');
    expect(decBerkas?.due?.iso).toContain('2027-01-14');
  });
});
