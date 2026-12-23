import { expect, test } from '@playwright/test';

test.describe('Tanya Proyek dengan Sitasi Segmen', () => {
  test('mengajukan pertanyaan di Tanya Proyek, melihat jawaban + sitasi, lalu membuka sumber terkait', async ({
    page,
  }) => {
    const emailUnik = `tanya-uji-${Date.now()}-${Math.floor(Math.random() * 10000)}@notula.local`;

    await page.goto('/register');
    await page.getByLabel('Nama lengkap').fill('Penguji Tanya');
    await page.getByLabel('Alamat email').fill(emailUnik);
    await page.getByLabel('Kata sandi', { exact: true }).fill('SandiAman123!');
    await page.getByRole('button', { name: 'Buat akun' }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByLabel('Nama proyek').fill('Proyek Tanya Jawab');
    await page.getByLabel('Fokus bahasan').fill('Koordinasi seminar kampus');
    await page.getByRole('button', { name: 'Buat Proyek' }).click();

    await expect(page).toHaveURL(/\/projects\/[a-zA-Z0-9-]+$/);
    await page.getByRole('main').getByRole('link', { name: 'Tambah Sumber' }).first().click();
    await page.getByLabel('Judul sumber').fill('Notulen Rapat Aula');
    await page
      .getByLabel('Isi percakapan atau catatan')
      .fill('Budi: Tolong Rina cek proyektor aula besok pukul 09.00 WIB.');
    await page.getByRole('button', { name: 'Lanjut Ekstrak' }).click();

    await expect(page).toHaveURL(/\/sources\/[a-zA-Z0-9-]+$/);
    // Tunggu pekerja ekstraksi latar belakang selesai agar transaksi ganti segmen tidak berlomba dengan FTS Tanya Proyek.
    await expect(page.getByText('Selesai diurai', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#seg-1')).toBeVisible();

    await page.getByRole('link', { name: 'Tanya Proyek' }).click();
    await expect(page).toHaveURL(/\/projects\/[a-zA-Z0-9-]+\/ask$/);

    await page.getByLabel('Tanya Proyek').fill('Siapa yang cek proyektor aula?');
    await page.getByRole('button', { name: 'Cari Jawaban' }).click();

    await expect(page.getByRole('heading', { name: 'Ringkasan dari catatan proyek' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Bukti segmen terkait/i })).toBeVisible();
    await expect(page.getByText('#001', { exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Lihat sumber' }).first().click();
    await expect(page).toHaveURL(/\/projects\/[a-zA-Z0-9-]+\/sources\/[a-zA-Z0-9-]+\?seg=1$/);
    await expect(page.locator('#seg-1[data-tersorot="true"]')).toBeVisible();

    // Buat item manual langsung dari baris segmen #001 (fallback tombol baris ramah sentuh).
    await page.getByRole('button', { name: '+ Jadikan item' }).first().click();
    await page.getByLabel('Judul item').fill('Periksa proyektor aula utama');
    await page.getByRole('button', { name: 'Simpan ke proyek' }).click();

    await page.getByRole('link', { name: 'Papan Tugas' }).click();
    await expect(page.getByText('Periksa proyektor aula utama')).toBeVisible();
    await page.getByRole('button', { name: 'Periksa proyektor aula utama' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(/menambahkan item ini secara manual/i)).toBeVisible();
  });
});
