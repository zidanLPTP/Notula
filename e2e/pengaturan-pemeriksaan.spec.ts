import { expect, test } from '@playwright/test';

test.describe('Pengaturan Pemeriksaan Lanjutan & Pemakaian Kuota', () => {
  test('simpan pengaturan pemeriksaan lanjutan dan lihat statistik kuota bulanan', async ({
    page,
  }) => {
    const emailUnik = `kuota-uji-${Date.now()}-${Math.floor(Math.random() * 10000)}@notula.local`;

    await page.goto('/register');
    await page.getByLabel('Nama lengkap').fill('Penguji Kuota');
    await page.getByLabel('Alamat email').fill(emailUnik);
    await page.getByLabel('Kata sandi', { exact: true }).fill('SandiAman123!');
    await page.getByRole('button', { name: 'Buat akun' }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByLabel('Nama proyek').fill('Proyek Pengaturan');
    await page.getByLabel('Fokus bahasan').fill('Uji halaman pemeriksaan lanjutan.');
    await page.getByRole('button', { name: 'Buat Proyek' }).click();

    await page.goto('/settings/processing');
    await expect(
      page.getByRole('heading', { name: 'Pemeriksaan lanjutan (opsional)' }),
    ).toBeVisible();

    await page.getByLabel('Mode pemrosesan').selectOption('cloud');
    await page.getByLabel('Alamat server').fill('https://api.openai.com/v1');
    await page.getByLabel('Nama model').fill('gpt-4o-mini');
    await page.getByRole('button', { name: 'Simpan pengaturan' }).click();

    await expect(
      page.getByText('Pengaturan pemeriksaan lanjutan berhasil diperbarui.'),
    ).toBeVisible();

    await page.getByRole('link', { name: 'Pemakaian Kuota' }).click();
    await expect(page).toHaveURL(/\/settings\/usage$/);
    await expect(page.getByRole('heading', { name: 'Pemakaian kuota bulanan' })).toBeVisible();
    await expect(page.getByText('Jumlah pemeriksaan', { exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Privasi & Akun' }).click();
    await expect(page).toHaveURL(/\/settings\/privacy$/);
    await expect(page.getByRole('button', { name: 'Unduh data akun (JSON)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hapus akun permanen' })).toBeVisible();
  });
});
