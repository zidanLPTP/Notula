import { expect, test } from '@playwright/test';

test.describe('Alur Meja Koreksi, Papan Tugas, Daftar, & Side Peek', () => {
  test('impor teks -> ekstrak ke Meja Koreksi -> terima draf -> tampil di Papan & Daftar -> Side Peek & pindah status', async ({
    page,
  }) => {
    const emailUnik = `koreksi-${Date.now()}-${Math.floor(Math.random() * 10000)}@notula.local`;

    await page.goto('/register');
    await page.getByLabel('Nama lengkap').fill('Penguji Koreksi');
    await page.getByLabel('Alamat email').fill(emailUnik);
    await page.getByLabel('Kata sandi', { exact: true }).fill('SandiAman123!');
    await page.getByRole('button', { name: 'Buat akun' }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await page.getByLabel('Nama proyek').fill('Proyek Meja Koreksi E2E');
    await page
      .getByLabel('Fokus bahasan')
      .fill('Menguji alur ekstraksi sumber hingga Papan Tugas dan Side Peek.');
    await page.getByRole('button', { name: 'Buat Proyek' }).click();

    await expect(page).toHaveURL(/\/projects\/.+$/);
    await page.getByRole('main').getByRole('link', { name: 'Tambah Sumber' }).first().click();
    await expect(page).toHaveURL(/\/projects\/.+\/sources\/new$/);
    await page.getByLabel('Judul sumber').fill('Notulen Rapat Harian');
    await page
      .getByLabel('Isi percakapan atau catatan')
      .fill(
        [
          '14/12/26 09.00 - Raka: Tolong Dina rapikan berkas demo besok.',
          '14/12/26 09.05 - Budi: Fix kita pakai tema terang untuk presentasi.',
        ].join('\n'),
      );
    await page.getByRole('button', { name: 'Lanjut Ekstrak' }).click();

    await expect(page).toHaveURL(/\/projects\/.+\/sources\/.+/);
    // Tunggu worker_threads selesai memproses sehingga tombol Meja Koreksi muncul.
    const tombolMejaKoreksi = page.getByRole('link', { name: 'Periksa di Meja Koreksi' });
    await expect(tombolMejaKoreksi).toBeVisible({ timeout: 15_000 });
    await tombolMejaKoreksi.click();

    await expect(page).toHaveURL(/\/projects\/.+\/review\/.+/);
    await expect(page.getByText('#NTL-001')).toBeVisible();

    // Terima semua draf yang tampil (tombol Terima pertama berulang hingga kosong atau Terima semua yang yakin).
    const tombolTerimaPertama = page.getByRole('button', { name: /^Terima #NTL-/ }).first();
    await expect(tombolTerimaPertama).toBeVisible();
    await tombolTerimaPertama.click();

    // Pindah ke Papan Tugas dan pastikan item terkonfirmasi muncul di tab Perlu dikerjakan.
    await page.getByRole('link', { name: 'Papan Tugas' }).first().click();
    await expect(page).toHaveURL(/\/projects\/.+\/board/);
    await expect(page.getByText('#NTL-001')).toBeVisible();
    await expect(page.getByRole('tab', { name: /Perlu dikerjakan\s*1/ })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Dikerjakan\s*0/ })).toBeVisible();

    // Pindahkan status ke Dikerjakan lewat tombol kartu tanpa membuka Side Peek.
    await page.locator('article').getByRole('button', { name: 'Dikerjakan' }).first().click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('tab', { name: /Perlu dikerjakan\s*0/ })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Dikerjakan\s*1/ })).toBeVisible();

    // Buka tab Selesai (kosong) lalu tab Dikerjakan untuk memastikan panel sesuai.
    await page.getByRole('tab', { name: /Selesai/ }).click();
    await expect(page.getByRole('tabpanel')).toBeVisible();
    await page.getByRole('tab', { name: /Dikerjakan/ }).click();
    await expect(page.getByText('#NTL-001')).toBeVisible();
    await expect(
      page.locator('article').getByRole('button', { name: 'Selesai' }).first(),
    ).toBeVisible();

    // Buka Side Peek dari judul kartu, sunting catatan, lalu tutup dengan Esc.
    await page
      .locator('article button')
      .filter({ hasText: /rapikan|demo|tema/i })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Catatan tambahan').fill('Sudah dicek di pengujian E2E.');
    await dialog.getByRole('button', { name: 'Simpan perubahan' }).click();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Cek tampilan Daftar/Tabel & pil filter cepat.
    await page.getByRole('link', { name: 'Daftar' }).first().click();
    await expect(page).toHaveURL(/\/projects\/.+\/list/);
    await expect(page.getByText('#NTL-001')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Lewat Tenggat' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Minggu Ini' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Belum Ada PJ' })).toHaveCount(0);

    const dropdownPj = page.getByLabel('Filter penanggung jawab');
    await dropdownPj.selectOption({ label: 'Tanpa PJ' });
    await dropdownPj.selectOption({ label: 'Semua PJ' });
    await expect(page.getByText('#NTL-001')).toBeVisible();
  });
});
