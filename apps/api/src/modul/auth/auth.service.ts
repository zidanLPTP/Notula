import type { MasukanDaftar, MasukanMasuk, MasukanSuntingProfil } from '@notula/shared';
import { GalatAplikasi } from '../../infra/error.js';
import { hashKataSandi, verifikasiKataSandi } from '../../infra/sandi.js';
import { buatIdUnik, buatTokenAcak, hashToken } from '../../infra/token.js';
import type { AuthRepository } from './auth.repository.js';

const MASA_BERLAKU_SESI_MS = 1000 * 60 * 60 * 24 * 7; // 7 hari

export class AuthService {
  constructor(private readonly repo: AuthRepository) {}

  async daftar(masukan: MasukanDaftar) {
    const sudahAda = this.repo.cariPenggunaDenganEmail(masukan.email);
    if (sudahAda) {
      throw new GalatAplikasi(409, 'EMAIL_TERDAFTAR', 'Alamat email sudah terdaftar.');
    }

    const userId = buatIdUnik();
    const workspaceId = buatIdUnik();
    const sessionId = buatIdUnik();
    const tokenMentah = buatTokenAcak(32);
    const tokenHash = hashToken(tokenMentah);
    const passwordHash = await hashKataSandi(masukan.password);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + MASA_BERLAKU_SESI_MS).toISOString();

    this.repo.buatAkunDanRuangKerja({
      userId,
      workspaceId,
      sessionId,
      name: masukan.name,
      email: masukan.email,
      passwordHash,
      tokenHash,
      expiresAt,
      nowIso: now.toISOString(),
    });

    const profil = this.repo.ambilProfilLengkap(userId, workspaceId);
    if (!profil) {
      throw new GalatAplikasi(500, 'GALAT_INTERNAL', 'Gagal menyiapkan profil baru.');
    }

    return { profil, tokenMentah };
  }

  async masuk(masukan: MasukanMasuk) {
    const pengguna = this.repo.cariPenggunaDenganEmail(masukan.email);
    if (!pengguna) {
      throw new GalatAplikasi(401, 'KREDENSIAL_SALAH', 'Email atau kata sandi tidak sesuai.');
    }

    const cocok = await verifikasiKataSandi(masukan.password, pengguna.password_hash);
    if (!cocok) {
      throw new GalatAplikasi(401, 'KREDENSIAL_SALAH', 'Email atau kata sandi tidak sesuai.');
    }

    const sessionId = buatIdUnik();
    const tokenMentah = buatTokenAcak(32);
    const tokenHash = hashToken(tokenMentah);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + MASA_BERLAKU_SESI_MS).toISOString();

    this.repo.buatSesi({
      id: sessionId,
      userId: pengguna.id,
      tokenHash,
      expiresAt,
      nowIso: now.toISOString(),
    });

    const sesi = this.repo.cariSesiAktifDenganHash(tokenHash, now.toISOString());
    if (!sesi) {
      throw new GalatAplikasi(500, 'GALAT_INTERNAL', 'Gagal membuat sesi masuk.');
    }

    const profil = this.repo.ambilProfilLengkap(pengguna.id, sesi.workspaceId);
    return { profil, tokenMentah };
  }

  keluar(sessionId: string) {
    this.repo.hapusSesiDenganId(sessionId);
  }

  ambilSaya(userId: string, workspaceId: string) {
    const profil = this.repo.ambilProfilLengkap(userId, workspaceId);
    if (!profil) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Profil pengguna tidak ditemukan.');
    }
    return profil;
  }

  suntingSaya(userId: string, workspaceId: string, masukan: MasukanSuntingProfil) {
    this.repo.perbaruiProfil(userId, {
      ...(masukan.name !== undefined ? { name: masukan.name } : {}),
      ...(masukan.tz !== undefined ? { tz: masukan.tz } : {}),
    });
    return this.ambilSaya(userId, workspaceId);
  }

  eksporAkun(userId: string, workspaceId: string) {
    return this.repo.eksporDataAkun(userId, workspaceId);
  }

  hapusAkun(userId: string) {
    this.repo.hapusAkun(userId);
  }
}
