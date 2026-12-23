import { expect, test } from '@playwright/test';

test.describe('Alur halaman email autentikasi', () => {
  test('forgot-password, reset-password, verify-email, dan badge status email di pengaturan', async ({
    page,
  }) => {
    const emailUji = `auth-e2e-${Date.now()}-${Math.floor(Math.random() * 10000)}@notula.local`;

    // 1. /forgot-password: navigasi dari /login, validasi input, dan respons anti-enumerasi.
    await page.goto('/login');
    await page.getByRole('link', { name: 'Lupa kata sandi?' }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    await expect(page.getByRole('heading', { name: 'Lupa kata sandi' })).toBeVisible();

    await page.getByRole('button', { name: 'Kirim tautan atur ulang' }).click();
    await expect(page.getByText('Alamat email tidak valid')).toBeVisible();

    await page.getByLabel('Alamat email').fill('tidak-terdaftar@contoh.id');
    await page.getByRole('button', { name: 'Kirim tautan atur ulang' }).click();
    await expect(page.getByRole('heading', { name: 'Permintaan diterima' })).toBeVisible();
    await expect(page.getByText(/Jika alamat email tersebut terdaftar/i)).toBeVisible();

    // 2. /reset-password: token hilang dan token tidak valid tampil ramah + bersihkan URL bar.
    await page.goto('/reset-password');
    await expect(
      page.getByText(/Tautan atur ulang kata sandi tidak ditemukan/i),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Minta tautan baru' })).toBeVisible();

    await page.goto('/reset-password?token=token-tidak-valid-1234567890');
    await expect(page).toHaveURL(/\/reset-password$/);
    await page.getByLabel('Kata sandi baru', { exact: true }).fill('SandiBaruAman123!');
    await page.getByLabel('Konfirmasi kata sandi baru').fill('SandiBaruAman123!');
    await page.getByRole('button', { name: 'Simpan kata sandi baru' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Minta tautan baru' })).toBeVisible();

    // 3. /verify-email: token hilang dan token tidak valid ditangani rapi + bersihkan URL bar.
    await page.goto('/verify-email');
    await expect(
      page.getByRole('heading', { name: 'Tautan verifikasi tidak berlaku' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Kirim ulang email verifikasi' })).toBeVisible();

    await page.goto('/verify-email?token=token-verif-asal-1234567890');
    await expect(page).toHaveURL(/\/verify-email$/);
    await expect(
      page.getByRole('heading', { name: 'Tautan verifikasi tidak berlaku' }),
    ).toBeVisible();

    // 4. /settings/general: badge status verifikasi email tampil sesuai akun baru (belum terverifikasi).
    await page.goto('/register');
    await page.getByLabel('Nama lengkap').fill('Pengguna Uji Email');
    await page.getByLabel('Alamat email').fill(emailUji);
    await page.getByLabel('Kata sandi', { exact: true }).fill('SandiAman123!');
    await page.getByRole('button', { name: 'Buat akun' }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto('/settings/general');
    await expect(page.getByText('Status email')).toBeVisible();
    await expect(page.getByText('Belum terverifikasi')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Kirim ulang email verifikasi' })).toBeVisible();

    // 5. /settings/general: form Ubah Kata Sandi (validasi, sandi lama salah, dan sukses).
    await expect(page.getByRole('heading', { name: 'Ubah kata sandi' })).toBeVisible();
    await page.getByLabel('Kata sandi saat ini').fill('SalahTotal123!');
    await page.getByLabel('Kata sandi baru', { exact: true }).fill('SandiBaruAman456!');
    await page.getByLabel('Konfirmasi kata sandi baru').fill('BedaSendiri456!');
    await page.getByRole('button', { name: 'Simpan kata sandi baru' }).click();
    await expect(page.getByText('Konfirmasi kata sandi baru belum sama.')).toBeVisible();

    await page.getByLabel('Konfirmasi kata sandi baru').fill('SandiBaruAman456!');
    await page.getByRole('button', { name: 'Simpan kata sandi baru' }).click();
    await expect(page.getByRole('alert')).toContainText(/tidak sesuai/i);

    await page.getByLabel('Kata sandi saat ini').fill('SandiAman123!');
    await page.getByRole('button', { name: 'Simpan kata sandi baru' }).click();
    await expect(page.getByText(/Kata sandi berhasil diperbarui/i)).toBeVisible();
  });
});
