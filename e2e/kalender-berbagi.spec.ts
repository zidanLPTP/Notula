import { expect, test } from '@playwright/test';

test.describe('Alur Kalender, Pencarian Ctrl K, dan Berbagi Tamu', () => {
  test('kalender proyek & universal -> Ctrl K -> buat tautan berbagi -> akses tamu tanpa login -> cabut tautan', async ({
    browser,
    page,
  }) => {
    const emailUnik = `tamu-uji-${Date.now()}-${Math.floor(Math.random() * 10000)}@notula.local`;

    await page.goto('/register');
    await page.getByLabel('Nama lengkap').fill('Pemilik Proyek T6');
    await page.getByLabel('Alamat email').fill(emailUnik);
    await page.getByLabel('Kata sandi', { exact: true }).fill('SandiAman123!');
    await page.getByRole('button', { name: 'Buat akun' }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByLabel('Nama proyek').fill('Proyek Kalender & Tamu');
    await page
      .getByLabel('Fokus bahasan')
      .fill('Menguji kalender universal, Ctrl K, dan berbagi tamu.');
    await page.getByRole('button', { name: 'Buat Proyek' }).click();

    await expect(page).toHaveURL(/\/projects\/.+$/);
    await page.getByRole('main').getByRole('link', { name: 'Tambah Sumber' }).first().click();
    await expect(page).toHaveURL(/\/projects\/.+\/sources\/new$/);

    await page.getByLabel('Judul sumber').fill('Rapat Jadwal Demo');
    await page
      .getByLabel('Isi percakapan atau catatan')
      .fill('14/12/26 09.00 - Dina: Tolong Raka kirim dokumen kalender besok jam 10.');
    await page.getByRole('button', { name: 'Lanjut Ekstrak' }).click();

    const tombolKoreksi = page.getByRole('link', { name: 'Periksa di Meja Koreksi' });
    await expect(tombolKoreksi).toBeVisible({ timeout: 15_000 });
    await tombolKoreksi.click();

    const tombolTerima = page.getByRole('button', { name: /^Terima #NTL-/ }).first();
    await expect(tombolTerima).toBeVisible();
    await tombolTerima.click();

    // Cek Kalender Proyek & Kalender Universal.
    await page.getByRole('link', { name: 'Kalender Proyek' }).first().click();
    await expect(page).toHaveURL(/\/projects\/.+\/calendar/);
    await expect(page.getByRole('heading', { name: 'Kalender Proyek' })).toBeVisible();

    await page.getByRole('link', { name: '<- Semua Proyek' }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: 'Kalender Universal' })).toBeVisible();

    // Uji Ctrl K pencarian cepat.
    await page.keyboard.press('Control+k');
    const inputCari = page.getByPlaceholder('Cari item atau segmen lintas proyek (Ctrl K)...');
    await expect(inputCari).toBeVisible();
    await inputCari.fill('dokumen');
    await expect(page.getByText('#NTL-001')).toBeVisible();
    await page.keyboard.press('Escape');

    // Buka proyek lagi dan buat tautan berbagi mode Edit.
    await page.getByRole('link', { name: 'Buka proyek' }).first().click();
    await page.getByRole('main').getByRole('button', { name: 'Bagikan' }).click();
    await page.getByLabel('Izin akses tautan').selectOption('edit');
    await page.getByRole('button', { name: 'Buat tautan berbagi' }).click();

    const urlTamu = await page.getByLabel('URL tautan berbagi').inputValue();
    expect(urlTamu).toContain('/s/');

    // Buka tautan di konteks browser baru (tanpa login).
    const konteksTamu = await browser.newContext();
    const halamanTamu = await konteksTamu.newPage();
    await halamanTamu.goto(urlTamu);
    await expect(halamanTamu.getByText(/Kamu masuk sebagai/)).toBeVisible();
    await expect(halamanTamu.getByText('#NTL-001')).toBeVisible();

    // Tamu Editor memindahkan status ke Dikerjakan.
    await halamanTamu.getByRole('button', { name: 'Dikerjakan', exact: true }).first().click();
    await halamanTamu.getByRole('tab', { name: /Dikerjakan/ }).click();
    await expect(halamanTamu.getByRole('button', { name: 'Selesai', exact: true }).first()).toBeVisible();

    // Pemilik mencabut tautan, lalu tamu memuat ulang -> tertolak.
    await page.getByRole('button', { name: 'Cabut' }).first().click();
    await expect(page.getByText('Belum ada tautan berbagi aktif (mode Pribadi).')).toBeVisible();

    await halamanTamu.reload();
    await expect(halamanTamu.getByRole('heading', { name: 'Tautan tidak tersedia' })).toBeVisible();
    await konteksTamu.close();
  });
});
