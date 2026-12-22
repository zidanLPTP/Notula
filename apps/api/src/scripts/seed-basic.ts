import { muatKonfigurasi } from '../config/env.js';
import { bukaBasisData } from '../db/client.js';
import { AuthRepository } from '../modul/auth/auth.repository.js';
import { AuthService } from '../modul/auth/auth.service.js';
import { OrangRepository } from '../modul/orang/orang.repository.js';
import { OrangService } from '../modul/orang/orang.service.js';
import { ProyekRepository } from '../modul/proyek/proyek.repository.js';
import { ProyekService } from '../modul/proyek/proyek.service.js';

async function jalankanSeedDasar() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('[seed] Skrip seed akun demo dilarang dijalankan pada lingkungan produksi.');
  }
  const kataSandiDemo = process.env.DEMO_SEED_PASSWORD?.trim();
  if (!kataSandiDemo) {
    throw new Error(
      '[seed] DEMO_SEED_PASSWORD belum diisi. Set variabel lingkungan DEMO_SEED_PASSWORD sebelum menjalankan seed:basic.',
    );
  }

  const env = muatKonfigurasi();
  const koneksiDb = await bukaBasisData({
    databaseUrl: env.DATABASE_URL,
    poolMax: 2,
    schema: env.DB_SCHEMA,
  });

  try {
    const authRepo = new AuthRepository(koneksiDb.db, koneksiDb.pool);
    const authService = new AuthService(authRepo);
    const emailDemo = 'demo@notula.local';

    let userId: string;
    let workspaceId: string;

    const sudahAda = await authRepo.cariPenggunaDenganEmail(emailDemo);
    if (sudahAda) {
      const dataMasuk = await authService.masuk({ email: emailDemo, password: kataSandiDemo });
      userId = dataMasuk.profil!.user.id;
      workspaceId = dataMasuk.profil!.workspace.id;
      console.info(`[seed] Akun demo sudah ada (${emailDemo}), melewati pembuatan akun.`);
    } else {
      const hasil = await authService.daftar({
        name: 'Pengguna Demo',
        email: emailDemo,
        password: kataSandiDemo,
      });
      userId = hasil.profil.user.id;
      workspaceId = hasil.profil.workspace.id;
      console.info(`[seed] Akun demo dibuat (${emailDemo}).`);
    }

    const proyekRepo = new ProyekRepository(koneksiDb.db);
    const proyekService = new ProyekService(proyekRepo);
    const proyekSaatIni = await proyekService.daftar(workspaceId);
    let projectId = proyekSaatIni[0]?.id;

    if (!projectId) {
      const dibuat = await proyekService.buat(workspaceId, {
        name: 'Proyek KP Notula',
        focus_summary: 'Menyusun fondasi ruang kerja, kalender proyek, dan alur koreksi catatan.',
        category: 'kuliah',
        color: 'laut',
        start_date: '2026-12-16',
        end_date: '2027-01-16',
      });
      projectId = dibuat.id;
      console.info('[seed] 1 proyek contoh ditambahkan.');
    }

    const orangRepo = new OrangRepository(koneksiDb.db);
    const orangService = new OrangService(orangRepo, proyekRepo);
    if ((await orangService.daftar(workspaceId, projectId)).length === 0) {
      await orangService.buat(workspaceId, projectId, {
        display_name: 'Dina',
        aliases: ['din', '@dina'],
      });
      await orangService.buat(workspaceId, projectId, {
        display_name: 'Budi',
        aliases: ['mas budi'],
      });
      console.info('[seed] 2 orang contoh ditambahkan.');
    }

    console.info(`[seed] Selesai untuk user=${userId} workspace=${workspaceId}.`);
  } finally {
    await koneksiDb.tutup();
  }
}

jalankanSeedDasar().catch((err) => {
  console.error('[seed] Gagal:', err);
  process.exit(1);
});
