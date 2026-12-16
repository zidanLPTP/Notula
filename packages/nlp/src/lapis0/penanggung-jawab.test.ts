import { describe, expect, it } from 'vitest';
import { parseSource } from '../pengurai/urai-sumber.js';
import { normalize } from './normalisasi.js';
import { resolveAssignee } from './penanggung-jawab.js';

const ORANG_CONTOH = [
  { id: 'u-dina', displayName: 'Dina', aliases: ['din', '@dina'] },
  { id: 'u-budi', displayName: 'Budi', aliases: ['mas budi'] },
];

describe('resolveAssignee() - prioritas 1-6, cold-start, dan mode tanpa pembicara', () => {
  it('mengutamakan @mention, nama/alias (dengan toleransi salah ketik 1 huruf), dan cold-start huruf kecil', () => {
    const parsed = parseSource({
      rawText:
        'raka: coba cek.\n@dina tolong cek RAB.\ndinaa tolong periksa bab 2.\ntolong pak hendra tanda tangan besok.',
      type: 'text',
    });

    const pMention = resolveAssignee({
      hasilNorm: normalize(parsed.segments[1]!.text),
      segmenSaatIni: parsed.segments[1]!,
      indeksSegmen: 1,
      parsed,
      konteks: { people: ORANG_CONTOH },
    });
    expect(pMention.assignee).toEqual({ personId: 'u-dina', name: 'Dina', reason: 'mention' });

    const pSalahKetik = resolveAssignee({
      hasilNorm: normalize(parsed.segments[2]!.text),
      segmenSaatIni: parsed.segments[2]!,
      indeksSegmen: 2,
      parsed,
      konteks: { people: ORANG_CONTOH },
    });
    expect(pSalahKetik.assignee).toEqual({ personId: 'u-dina', name: 'Dina', reason: 'name' });
    expect(pSalahKetik.needsCheck).toBe(true);

    // Cold-start saat people kosong
    const pColdStart = resolveAssignee({
      hasilNorm: normalize(parsed.segments[3]!.text),
      segmenSaatIni: parsed.segments[3]!,
      indeksSegmen: 3,
      parsed,
      konteks: { people: [] },
    });
    expect(pColdStart.assignee).toEqual({ name: 'Pak Hendra', reason: 'candidate_name' });
    expect(pColdStart.needsCheck).toBe(true);
  });

  it('menyelesaikan komitmen orang pertama & pola konfirmasi saat has_speakers=true', () => {
    const teks = [
      '14/12/26 09.00 - Dina: Tolong rapikan lampiran jadwal.',
      '14/12/26 09.02 - Budi: Siaaap 👍',
      '14/12/26 09.05 - Tari: Nanti aku yang kirim ke dosen pembimbing.',
    ].join('\n');

    const parsed = parseSource({ rawText: teks, type: 'text' });

    const pAck = resolveAssignee({
      hasilNorm: normalize(parsed.segments[0]!.text),
      segmenSaatIni: parsed.segments[0]!,
      indeksSegmen: 0,
      parsed,
      konteks: { people: ORANG_CONTOH },
    });
    expect(pAck.assignee).toEqual({ personId: 'u-budi', name: 'Budi', reason: 'ack' });

    const pCommit = resolveAssignee({
      hasilNorm: normalize(parsed.segments[2]!.text),
      segmenSaatIni: parsed.segments[2]!,
      indeksSegmen: 2,
      parsed,
      konteks: { people: [] },
    });
    expect(pCommit.assignee).toEqual({ name: 'Tari', reason: 'commit' });
  });

  it('mematikan pola aku/siap saat has_speakers=false kecuali singleSpeakerOwner=true', () => {
    const transkripTanpaPembicara = [
      '1',
      '00:00:01,000 --> 00:00:05,000',
      'Nanti aku yang selesaikan bagian kesimpulan sebelum Jumat.',
      '',
      '2',
      '00:00:05,500 --> 00:00:08,000',
      'Siap',
    ].join('\n');

    const audioUmum = parseSource({
      rawText: transkripTanpaPembicara,
      type: 'audio',
      singleSpeakerOwner: false,
    });
    expect(audioUmum.has_speakers).toBe(false);

    const hasilTanpaPemilik = resolveAssignee({
      hasilNorm: normalize(audioUmum.segments[0]!.text),
      segmenSaatIni: audioUmum.segments[0]!,
      indeksSegmen: 0,
      parsed: audioUmum,
      konteks: { people: [], ownerName: 'Zidan' },
    });
    expect(hasilTanpaPemilik.assignee).toBeUndefined();
    expect(hasilTanpaPemilik.needsCheck).toBe(true);
    expect(hasilTanpaPemilik.reasonNote).toBe('Tanpa pemisah pembicara');

    // Catatan suara pribadi (1 pembicara) memetakan kata ganti pertama ke pemilik
    const audioPribadi = parseSource({
      rawText: transkripTanpaPembicara,
      type: 'audio',
      singleSpeakerOwner: true,
    });
    const hasilPribadi = resolveAssignee({
      hasilNorm: normalize(audioPribadi.segments[0]!.text),
      segmenSaatIni: audioPribadi.segments[0]!,
      indeksSegmen: 0,
      parsed: audioPribadi,
      konteks: { people: [], ownerName: 'Zidan' },
    });
    expect(hasilPribadi.assignee).toEqual({ name: 'Zidan', reason: 'owner_voice_note' });
  });

  it('menandai kelompok ("kita/tim") sebagai tanpa PJ dan tidak salah menangkap kata bukan-nama pada teks huruf kecil', () => {
    const parsed = parseSource({
      rawText: 'Tolong kita cek laporan bersama sebelum rapat.\ndina tolong cek berkas.',
      type: 'text',
    });

    const pKelompok = resolveAssignee({
      hasilNorm: normalize(parsed.segments[0]!.text),
      segmenSaatIni: parsed.segments[0]!,
      indeksSegmen: 0,
      parsed,
      konteks: { people: [] },
    });
    expect(pKelompok.assignee).toBeUndefined();

    const pDina = resolveAssignee({
      hasilNorm: normalize(parsed.segments[1]!.text),
      segmenSaatIni: parsed.segments[1]!,
      indeksSegmen: 1,
      parsed,
      konteks: { people: [] },
    });
    expect(pDina.assignee).toEqual({ name: 'Dina', reason: 'candidate_name' });
  });
});
