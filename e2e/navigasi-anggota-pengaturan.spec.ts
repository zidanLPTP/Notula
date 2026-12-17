import { expect, test } from '@playwright/test';

test.describe('Navigasi anggota per proyek dan sorotan sidebar pengaturan', () => {
  test('sidebar global vs proyek, halaman /projects/:id/members, dan 4 tab pengaturan dengan sorotan aktif', async ({
    page,
  }) => {
    const emailUnik = `nav-anggota-${Date.now()}-${Math.floor(Math.random() * 10000)}@notula.local`;

    await page.goto('/register');
    await page.getByLabel('Nama lengkap').fill('Penguji Navigasi');
    await page.getByLabel('Alamat email').fill(emailUnik);
    await page.getByLabel('Kata sandi', { exact: true }).fill('SandiAman123!');
    await page.getByRole('button', { name: 'Buat akun' }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByLabel('Nama proyek').fill('Laporan KP');
    await page.getByLabel('Fokus bahasan').fill('Bimbingan dan revisi.');
    await page.getByRole('button', { name: 'Buat Proyek' }).click();
    await expect(page).toHaveURL(/\/projects\/[^/]+$/);

    // Setelah membuat proyek pertama, kembali ke /dashboard untuk memeriksa sidebar global.
    await page.goto('/dashboard');
    const sidebar = page.locator('aside');
    await expect(sidebar.getByRole('link', { name: 'Pengaturan' })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'Daftar Anggota' })).toHaveCount(0);

    // Masuk ke proyek: sidebar bawah menampilkan Daftar Anggota & tidak menampilkan Pengaturan global,
    // sedangkan Pengaturan Proyek di menu utama tetap tampil.
    await page.getByRole('link', { name: /Laporan KP/ }).first().click();
    await expect(page).toHaveURL(/\/projects\/[^/]+$/);

    await expect(sidebar.getByRole('link', { name: 'Pengaturan Proyek' })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'Daftar Anggota' })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'Pengaturan', exact: true })).toHaveCount(0);

    // Klik Daftar Anggota -> membuka /projects/:id/members dengan sidebar proyek & sorotan aktif.
    await sidebar.getByRole('link', { name: 'Daftar Anggota' }).click();
    await expect(page).toHaveURL(/\/projects\/[^/]+\/members$/);
    await expect(sidebar.getByRole('link', { name: 'Daftar Anggota' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // Tambah Dito lalu uji penolakan duplikat @dito.
    await page.getByLabel('Nama tampilan').fill('Dito');
    await page.getByLabel('Alias panggilan (pisahkan dengan koma)').fill('Mas Dito');
    await page.getByRole('button', { name: 'Tambah anggota' }).click();
    await expect(page.getByText('Dito', { exact: true })).toBeVisible();

    await page.getByLabel('Nama tampilan').fill('@dito');
    await page.getByRole('button', { name: 'Tambah anggota' }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    // Kembali ke Beranda lalu buka Pengaturan: tab Daftar Orang hilang, 4 tab tersedia,
    // dan item Pengaturan di sidebar tetap aktif pada seluruh 4 tab.
    await sidebar.getByRole('link', { name: '<- Semua Proyek' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await sidebar.getByRole('link', { name: 'Pengaturan' }).click();
    await expect(page).toHaveURL(/\/settings\/general$/);

    await expect(page.getByRole('heading', { name: 'Pengaturan akun' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Daftar Orang' })).toHaveCount(0);
    await expect(sidebar.getByRole('link', { name: 'Pengaturan' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    for (const tab of [
      { label: 'Pemeriksaan Lanjutan', url: /\/settings\/processing$/ },
      { label: 'Pemakaian Kuota', url: /\/settings\/usage$/ },
      { label: 'Privasi & Akun', url: /\/settings\/privacy$/ },
      { label: 'Profil & Tampilan', url: /\/settings\/general$/ },
    ]) {
      await page.getByRole('link', { name: tab.label }).click();
      await expect(page).toHaveURL(tab.url);
      await expect(sidebar.getByRole('link', { name: 'Pengaturan' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    }

    // Uji Arsipkan -> Pulihkan -> Hapus permanen proyek dari Beranda.
    await sidebar.getByRole('link', { name: 'Beranda' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole('button', { name: 'Arsipkan' }).first().click();
    await expect(page.getByRole('button', { name: /Proyek diarsipkan \(1\)/ })).toBeVisible();

    await page.getByRole('button', { name: /Proyek diarsipkan \(1\)/ }).click();
    await page.getByRole('button', { name: 'Pulihkan' }).click();
    await expect(page.getByRole('button', { name: /Proyek diarsipkan/ })).toHaveCount(0);

    await page.getByRole('button', { name: 'Arsipkan' }).first().click();
    await page.getByRole('button', { name: /Proyek diarsipkan \(1\)/ }).click();
    await page.getByRole('button', { name: 'Hapus permanen' }).click();
    await page.getByRole('button', { name: 'Ya, hapus permanen' }).click();
    await expect(page.getByRole('button', { name: /Proyek diarsipkan/ })).toHaveCount(0);
  });
});
