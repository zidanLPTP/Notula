import { muatKonfigurasi } from '../config/env.js';
import { bukaBasisData } from '../db/client.js';
import { AuthRepository } from '../modul/auth/auth.repository.js';
import { AuthService } from '../modul/auth/auth.service.js';
import { OrangRepository } from '../modul/orang/orang.repository.js';
import { OrangService } from '../modul/orang/orang.service.js';
import { ProyekRepository } from '../modul/proyek/proyek.repository.js';
import { ProyekService } from '../modul/proyek/proyek.service.js';

async function jalankanSeedDasar() {
  const env = muatKonfigurasi();
  const koneksiDb = bukaBasisData(env.DATABASE_PATH);

  try {
    const authRepo = new AuthRepository(koneksiDb.db, koneksiDb.sqlite);
    const authService = new AuthService(authRepo);
    const emailDemo = 'demo@notula.local';

    let userId: string;
    let workspaceId: string;

    const sudahAda = authRepo.cariPenggunaDenganEmail(emailDemo);
    if (sudahAda) {
      const sesi = authService.masuk({ email: emailDemo, password: 'NotulaDemo123!' });
      const dataMasuk = await sesi;
      userId = dataMasuk.profil!.user.id;
      workspaceId = dataMasuk.profil!.workspace.id;
      console.info(`[seed] Akun demo sudah ada (${emailDemo}), melewati pembuatan akun.`);
    } else {
      const hasil = await authService.daftar({
        name: 'Pengguna Demo',
        email: emailDemo,
        password: 'NotulaDemo123!',
      });
      userId = hasil.profil.user.id;
      workspaceId = hasil.profil.workspace.id;
      console.info(`[seed] Akun demo dibuat (${emailDemo} / NotulaDemo123!).`);
    }

    const proyekRepo = new ProyekRepository(koneksiDb.db);
    const proyekService = new ProyekService(proyekRepo);
    const proyekSaatIni = proyekService.daftar(workspaceId);

    if (proyekSaatIni.length === 0) {
      proyekService.buat(workspaceId, {
        name: 'Proyek KP Notula',
        focus_summary: 'Menyusun fondasi ruang kerja, kalender proyek, dan alur koreksi catatan.',
        category: 'kuliah',
        color: 'laut',
        start_date: '2026-12-16',
        end_date: '2027-01-16',
      });
      console.info('[seed] 1 proyek contoh ditambahkan.');
    }

    const orangRepo = new OrangRepository(koneksiDb.db);
    const orangService = new OrangService(orangRepo);
    if (orangService.daftar(workspaceId).length === 0) {
      orangService.buat(workspaceId, { display_name: 'Dina', aliases: ['din', '@dina'] });
      orangService.buat(workspaceId, { display_name: 'Budi', aliases: ['mas budi'] });
      console.info('[seed] 2 orang contoh ditambahkan.');
    }

    console.info(`[seed] Selesai untuk user=${userId} workspace=${workspaceId}.`);
  } finally {
    koneksiDb.tutup();
  }
}

jalankanSeedDasar().catch((err) => {
  console.error('[seed] Gagal:', err);
  process.exit(1);
});
