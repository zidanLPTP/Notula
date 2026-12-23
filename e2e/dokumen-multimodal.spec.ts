import { expect, test } from '@playwright/test';

test.describe('Dokumen Pendukung Multimodal', () => {
  test('unggah CSV pendukung, tinjau potongan, tanya proyek dengan sitasi dokumen, lalu hapus', async ({
    page,
  }) => {
    const emailUji = `dok-e2e-${Date.now()}-${Math.floor(Math.random() * 10000)}@notula.local`;

    // Daftar akun dan buat proyek baru
    await page.goto('/register');
    await page.getByLabel('Nama lengkap').fill('Pengguna Dokumen');
    await page.getByLabel('Alamat email').fill(emailUji);
    await page.getByLabel('Kata sandi', { exact: true }).fill('SandiAman123!');
    await page.getByRole('button', { name: 'Buat akun' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByLabel('Nama proyek').fill('Proyek Dokumen E2E');
    await page.getByLabel('Fokus bahasan').fill('Pengujian unggah dokumen pendukung dan sitasi.');
    await page.getByRole('button', { name: 'Buat Proyek' }).click();
    await expect(page).toHaveURL(/\/projects\/[^/]+$/);

    // Buka halaman Dokumen Pendukung
    await page.getByRole('link', { name: 'Dokumen Pendukung' }).click();
    await expect(page).toHaveURL(/\/projects\/[^/]+\/documents$/);
    await expect(page.getByRole('heading', { name: 'Dokumen Pendukung' })).toBeVisible();

    // Unggah berkas CSV sintetis
    const csvBuffer = Buffer.from(
      'Komponen,Biaya,PenanggungJawab\nSewa Gedung,1500000,Rina\nKonsumsi Peserta,800000,Dito\n',
      'utf8',
    );
    await page.locator('input[type="file"]').setInputFiles({
      name: 'rab-kegiatan.csv',
      mimeType: 'text/csv',
      buffer: csvBuffer,
    });

    await expect(page.getByText('rab-kegiatan.csv')).toBeVisible();
    await expect(page.getByText('Teks & tabel siap')).toBeVisible();

    // Tinjau potongan terindeks
    await page.getByRole('button', { name: 'Lihat potongan' }).click();
    await expect(page.getByText(/Sewa Gedung/)).toBeVisible();
    await page.getByRole('button', { name: 'Tutup potongan' }).click();

    // Buka Tanya Proyek dan cari bukti dari dokumen
    await page.getByRole('link', { name: 'Tanya Proyek' }).click();
    await page.getByPlaceholder(/Kapan jadwal pengumpulan/i).fill('Berapa biaya sewa gedung?');
    await page.getByRole('button', { name: 'Cari Jawaban' }).click();
    await expect(page.getByText(/Bukti dokumen pendukung/i)).toBeVisible();
    await expect(page.getByText('rab-kegiatan.csv').first()).toBeVisible();

    // Kembali ke Dokumen Pendukung dan hapus
    await page.getByRole('link', { name: 'Dokumen Pendukung' }).click();
    await page.getByRole('button', { name: 'Hapus' }).click();
    await expect(page.getByText('Belum ada dokumen pendukung')).toBeVisible();
  });
});
