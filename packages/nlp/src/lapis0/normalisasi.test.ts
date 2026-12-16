import { describe, expect, it } from 'vitest';
import { normalize, petakanRentangKeAsli } from './normalisasi.js';
import { segmentasiKalimat as pecahKalimat } from './segmentasi.js';

describe('Normalisasi + peta offset dan segmentasi kalimat', () => {
  it('menormalkan singkatan, huruf berulang, dan emoji konfirmasi sambil menjaga peta offset ke teks asli', () => {
    const asli = 'Tlg bsk cek LPJ yg baru ya, siaaap 👍';
    const hasil = normalize(asli);

    expect(hasil.ternormalisasi).toBe('tolong besok cek lpj yang baru ya, siap __konfirmasi__');
    expect(hasil.konfirmasiEmojiTerdeteksi).toBe(true);

    const idxCek = hasil.ternormalisasi.indexOf('cek lpj');
    const rentang = petakanRentangKeAsli(hasil, idxCek, idxCek + 'cek lpj'.length);
    expect(asli.slice(rentang.start, rentang.end)).toBe('cek LPJ');
  });

  it('menandai orang pertama dari variasi gaul (sy/gw/gue/aku)', () => {
    const h = normalize('Nanti gw yang handle lampiran.');
    expect(h.orangPertamaTerdeteksi).toBe(true);
    expect(h.ternormalisasi).toContain('aku yang handle');
  });

  it('memecah kalimat pada tanda baca dan butir daftar tanpa memotong singkatan bertitik atau jam', () => {
    const teks = [
      'Lihat tgl. 20 bersama dr. Sari pukul 10.00 di no. 5; tolong cek.',
      '- Draf bab 1 selesai',
      '• Siapkan berkas lampiran.',
      'Siap',
    ].join('\n');

    const kal = pecahKalimat(teks);
    expect(kal.map((k) => k.text)).toEqual([
      'Lihat tgl. 20 bersama dr. Sari pukul 10.00 di no. 5;',
      'tolong cek.',
      '- Draf bab 1 selesai',
      '• Siapkan berkas lampiran.',
      'Siap',
    ]);
  });
});
