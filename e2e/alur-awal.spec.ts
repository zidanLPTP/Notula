import { expect, test } from '@playwright/test';

test.describe('Alur fondasi Notula', () => {
  test('daftar akun -> onboarding buat proyek pertama -> masuk proyek -> keluar -> halaman publik & 404', async ({
    page,
  }) => {
    const daftarGalat: string[] = [];
    let izinkanStatus401 = false;
    page.on('pageerror', (err) => daftarGalat.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const teks = msg.text();
        if (izinkanStatus401 && teks.includes('status of 401')) {
          return;
        }
        daftarGalat.push(teks);
      }
    });

    const emailUnik = `uji-${Date.now()}-${Math.floor(Math.random() * 10000)}@notula.local`;

    await page.goto('/register');
    await expect(page.getByRole('heading', { name: 'Buat akun Notula' })).toBeVisible();

    await page.getByLabel('Nama lengkap').fill('Dina Mahasiswa');
    await page.getByLabel('Alamat email').fill(emailUnik);
    await page.getByLabel('Kata sandi', { exact: true }).fill('SandiAman123!');
    await page.getByRole('button', { name: 'Buat akun' }).click();

    // Otomatis masuk ke onboarding 0 proyek.
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Buat proyek pertamamu' })).toBeVisible();

    await page.getByLabel('Nama proyek').fill('Proyek Riset KP');
    await page
      .getByLabel('Fokus bahasan')
      .fill('Menyusun daftar komitmen rapat mingguan bersama tim.');
    await page.getByRole('button', { name: 'Buat Proyek' }).click();

    // Simpan instan tanpa fake loading langsung ke ruang proyek.
    await expect(page).toHaveURL(/\/projects\/.+$/);
    await expect(page.getByRole('heading', { name: 'Proyek Riset KP' })).toBeVisible();

    // Keluar dari ruang kerja.
    await page.getByRole('button', { name: 'Keluar' }).click();
    await expect(page).toHaveURL(/\/login$/);

    // Pastikan rute terlindungi kembali ke /login setelah logout (GET /api/v1/me memang 401).
    izinkanStatus401 = true;
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
    izinkanStatus401 = false;

    // Verifikasi halaman privasi UU PDP, blok perbandingan di Landing Page, dan halaman 404.
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Dua Sumber Masukan, Satu Alur Kerja' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tiga Cara Bereskan Hasil Rapat' })).toBeVisible();

    await page.goto('/privacy');
    await expect(page.getByRole('heading', { name: 'Pemberitahuan Privasi' })).toBeVisible();

    await page.goto('/halaman-yang-tidak-tersedia');
    await expect(page.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeVisible();

    expect(daftarGalat).toEqual([]);
  });
});
