import { expect, test } from '@playwright/test';

test.describe('Alur impor sumber Teks & Audio', () => {
  test('impor teks multibaris -> hapus raw -> impor audio mock dengan pratinjau sunting transkrip', async ({
    page,
  }) => {
    const daftarGalat: string[] = [];
    page.on('pageerror', (err) => daftarGalat.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        daftarGalat.push(msg.text());
      }
    });

    const emailUnik = `impor-${Date.now()}-${Math.floor(Math.random() * 10000)}@notula.local`;

    await page.goto('/register');
    await page.getByLabel('Nama lengkap').fill('Budi Peneliti');
    await page.getByLabel('Alamat email').fill(emailUnik);
    await page.getByLabel('Kata sandi', { exact: true }).fill('SandiAman123!');
    await page.getByRole('button', { name: 'Buat akun' }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByLabel('Nama proyek').fill('Proyek Impor Sumber');
    await page.getByLabel('Fokus bahasan').fill('Menyatukan catatan obrolan dan rekaman suara.');
    await page.getByRole('button', { name: 'Buat Proyek' }).click();

    await expect(page).toHaveURL(/\/projects\/.+$/);
    const urlProyek = page.url();

    // Masuk ke halaman Tambah Sumber lewat tombol di proyek.
    await page.getByRole('main').getByRole('link', { name: 'Tambah Sumber' }).first().click();
    await expect(page).toHaveURL(/\/projects\/.+\/sources\/new$/);

    // Pastikan tepat hanya ada 2 tab modalitas (Teks & Audio) tanpa pilihan format manual.
    const daftarTab = page.getByRole('tab');
    await expect(daftarTab).toHaveCount(2);

    await page.getByLabel('Judul sumber').fill('Obrolan Koordinasi Pagi');
    await page
      .getByLabel('Isi percakapan atau catatan')
      .fill(
        [
          '14/12/26 09.00 - Pesan dan panggilan terenkripsi secara end-to-end.',
          '14/12/26 09.05 - Dina: Tolong cek laporan bab tiga hari ini.',
          'Dan kirimkan ke pembimbing sore nanti.',
          '14/12/26 09.08 - +62 811-0000-0001: Siap, segera aku rapikan.',
        ].join('\n'),
      );
    await page.getByRole('button', { name: 'Lanjut Ekstrak' }).click();

    // Tampil di Detail Sumber dengan nomor margin #001, #002.
    await expect(page).toHaveURL(/\/projects\/.+\/sources\/(?!new).+$/);
    await expect(page.getByRole('heading', { name: 'Obrolan Koordinasi Pagi' })).toBeVisible();
    await expect(page.getByText('Obrolan bertimestamp')).toBeVisible();
    await expect(page.getByText('#001')).toBeVisible();
    await expect(page.getByText('#002')).toBeVisible();
    await expect(page.getByText('Dan kirimkan ke pembimbing sore nanti.')).toBeVisible();

    // Uji hapus teks mentah via modal konfirmasi.
    await page.getByRole('button', { name: 'Hapus teks mentah' }).click();
    await page.getByRole('button', { name: 'Ya, hapus teks mentah' }).click();
    await expect(
      page.getByText('Teks mentah dan baris segmen sudah dihapus sesuai kebijakan retensi.'),
    ).toBeVisible();

    // Kembali ke ruang proyek dan coba jalur Audio mock + Pratinjau Transkrip.
    await page.goto(urlProyek);
    await page.getByRole('main').getByRole('link', { name: 'Tambah Sumber' }).first().click();
    await page.getByRole('tab', { name: 'Audio' }).click();

    await expect(
      page.getByText(/Pastikan peserta rapat mengetahui dan menyetujui perekaman suara/i),
    ).toBeVisible();

    await page.getByLabel(/Catatan suara pribadi/i).check();

    const inputAudio = page.getByLabel(/Pilih rekaman suara/i);
    await inputAudio.setInputFiles({
      name: 'catatan-singkat.wav',
      mimeType: 'audio/wav',
      buffer: Buffer.from('RIFF0000WAVEfmt mock-audio-data'),
    });

    // Tunggu layar Pratinjau & Sunting Transkrip, lalu ubah isinya sebelum simpan.
    const kotakPratinjau = page.getByRole('textbox', {
      name: 'Periksa transkrip sebelum diekstrak',
    });
    await expect(kotakPratinjau).toBeVisible();
    const isiAwal = await kotakPratinjau.inputValue();
    await kotakPratinjau.fill(
      `${isiAwal}\n\n4\n00:00:22,000 --> 00:00:27,000\nTolong Raka cetak lampiran besok pagi.`,
    );

    await page.getByRole('button', { name: 'Lanjut Ekstrak' }).click();

    await expect(page).toHaveURL(/\/projects\/.+\/sources\/(?!new).+$/);
    await expect(page.getByText('Catatan suara pribadi (1 pembicara)')).toBeVisible();
    await expect(page.getByText('Tolong Raka cetak lampiran besok pagi.')).toBeVisible();

    expect(daftarGalat).toEqual([]);
  });
});
