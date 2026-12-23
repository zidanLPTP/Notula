import type {
  MasukanDaftar,
  MasukanKirimUlangVerifikasi,
  MasukanLupaSandi,
  MasukanMasuk,
  MasukanResetSandi,
  MasukanSuntingProfil,
  MasukanUbahSandi,
  MasukanVerifikasiEmail,
} from '@notula/shared';
import type { Logger } from 'pino';
import {
  kirimEmail,
  type FungsiFetchEmail,
  type KonfigurasiEmail,
} from '../../email/resend.js';
import {
  buatEmailKonfirmasiSandiDiubah,
  buatEmailResetSandi,
  buatEmailVerifikasi,
} from '../../email/template.js';
import { GalatAplikasi } from '../../infra/error.js';
import { hashKataSandi, verifikasiKataSandi } from '../../infra/sandi.js';
import { buatIdUnik, buatTokenAcak, hashToken } from '../../infra/token.js';
import { hapusSlashAkhir } from '../../infra/url.js';
import { hapusDaftarBerkasDokumen } from '../dokumen/validasi-file.js';
import type { AuthRepository } from './auth.repository.js';

const MASA_BERLAKU_SESI_MS = 1000 * 60 * 60 * 24 * 7; // 7 hari
const MASA_BERLAKU_VERIFIKASI_JAM = 24;
const MASA_BERLAKU_VERIFIKASI_MS = 1000 * 60 * 60 * MASA_BERLAKU_VERIFIKASI_JAM;
const MASA_BERLAKU_RESET_MENIT = 60;
const MASA_BERLAKU_RESET_MS = 1000 * 60 * MASA_BERLAKU_RESET_MENIT;
const COOLDOWN_KIRIM_EMAIL_MS = 60_000;

export interface OpsiAuthService {
  requireEmailVerification?: boolean;
  appUrl?: string;
  corsOrigin?: string;
  documentsStorageDir?: string;
  emailConfig?: KonfigurasiEmail;
  fetchEmail?: FungsiFetchEmail;
  logger?: Logger;
}

export function tentukanOriginAplikasi(appUrl?: string, corsOrigin?: string): string {
  const kandidat = [appUrl ?? '', ...(corsOrigin ?? '').split(',')];
  for (const mentah of kandidat) {
    const bersih = hapusSlashAkhir(mentah.trim());
    if (!bersih) continue;
    try {
      const parsed = new URL(bersih);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return `${parsed.origin}${hapusSlashAkhir(parsed.pathname)}`;
      }
    } catch {
      // Abaikan kandidat URL yang tidak valid.
    }
  }
  return 'http://127.0.0.1:5173';
}

function formatWaktuWib(iso: string): string {
  try {
    return (
      new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'long',
        timeStyle: 'short',
        timeZone: 'Asia/Jakarta',
      }).format(new Date(iso)) + ' WIB'
    );
  } catch {
    return iso;
  }
}

export class AuthService {
  private readonly requireEmailVerification: boolean;
  private readonly originAplikasi: string;
  private readonly documentsStorageDir: string;
  private readonly emailConfig: KonfigurasiEmail;
  private readonly fetchEmail?: FungsiFetchEmail;
  private readonly logger?: Logger;

  constructor(
    private readonly repo: AuthRepository,
    opsi: OpsiAuthService = {},
  ) {
    this.requireEmailVerification = opsi.requireEmailVerification ?? false;
    this.originAplikasi = tentukanOriginAplikasi(opsi.appUrl, opsi.corsOrigin);
    this.documentsStorageDir = opsi.documentsStorageDir ?? './data/documents';
    this.emailConfig = opsi.emailConfig ?? {
      nodeEnv: 'test',
      resendApiKey: '',
      emailFrom: '',
    };
    this.fetchEmail = opsi.fetchEmail;
    this.logger = opsi.logger;
  }

  private async kirimEmailVerifikasiUntuk(pengguna: {
    id: string;
    name: string;
    email: string;
  }): Promise<boolean> {
    const now = new Date();
    const waktuTerakhir = await this.repo.ambilWaktuTokenTerbaru(pengguna.id, 'verify_email');
    if (waktuTerakhir) {
      const selisih = now.getTime() - new Date(waktuTerakhir).getTime();
      if (selisih < COOLDOWN_KIRIM_EMAIL_MS) {
        return false;
      }
    }

    const tokenMentah = buatTokenAcak(32);
    const tokenHash = hashToken(tokenMentah);
    const expiresAt = new Date(now.getTime() + MASA_BERLAKU_VERIFIKASI_MS).toISOString();

    await this.repo.terbitkanTokenAuth({
      id: buatIdUnik(),
      userId: pengguna.id,
      type: 'verify_email',
      tokenHash,
      expiresAt,
      nowIso: now.toISOString(),
    });

    const url = `${this.originAplikasi}/verify-email?token=${encodeURIComponent(tokenMentah)}`;
    const pesan = buatEmailVerifikasi({
      to: pengguna.email,
      nama: pengguna.name,
      url,
      berlakuJam: MASA_BERLAKU_VERIFIKASI_JAM,
    });

    await kirimEmail(pesan, this.emailConfig, {
      fetchFn: this.fetchEmail,
      logger: this.logger,
    });
    return true;
  }

  async daftar(masukan: MasukanDaftar) {
    const sudahAda = await this.repo.cariPenggunaDenganEmail(masukan.email);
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

    await this.repo.buatAkunDanRuangKerja({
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

    // Bila verifikasi wajib aktif, cabut sesi awal agar pengguna memverifikasi email dulu.
    if (this.requireEmailVerification) {
      await this.repo.hapusSesiDenganId(sessionId);
    }

    try {
      await this.kirimEmailVerifikasiUntuk({
        id: userId,
        name: masukan.name,
        email: masukan.email,
      });
    } catch {
      this.logger?.warn(
        { event: 'email_verifikasi_gagal_saat_daftar' },
        'Gagal mengirim email verifikasi awal setelah registrasi.',
      );
    }

    const profil = await this.repo.ambilProfilLengkap(userId, workspaceId);
    if (!profil) {
      throw new GalatAplikasi(500, 'GALAT_INTERNAL', 'Gagal menyiapkan profil baru.');
    }

    return {
      profil,
      tokenMentah: this.requireEmailVerification ? null : tokenMentah,
      requiresVerification: this.requireEmailVerification,
    };
  }

  async masuk(masukan: MasukanMasuk) {
    const pengguna = await this.repo.cariPenggunaDenganEmail(masukan.email);
    if (!pengguna) {
      throw new GalatAplikasi(401, 'KREDENSIAL_SALAH', 'Email atau kata sandi tidak sesuai.');
    }

    const cocok = await verifikasiKataSandi(masukan.password, pengguna.password_hash);
    if (!cocok) {
      throw new GalatAplikasi(401, 'KREDENSIAL_SALAH', 'Email atau kata sandi tidak sesuai.');
    }

    if (this.requireEmailVerification && !pengguna.email_verified_at) {
      throw new GalatAplikasi(
        403,
        'EMAIL_BELUM_TERVERIFIKASI',
        'Alamat email Anda belum diverifikasi. Silakan cek kotak masuk atau kirim ulang tautan verifikasi.',
      );
    }

    const sessionId = buatIdUnik();
    const tokenMentah = buatTokenAcak(32);
    const tokenHash = hashToken(tokenMentah);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + MASA_BERLAKU_SESI_MS).toISOString();

    await this.repo.buatSesi({
      id: sessionId,
      userId: pengguna.id,
      tokenHash,
      expiresAt,
      nowIso: now.toISOString(),
    });

    const sesi = await this.repo.cariSesiAktifDenganHash(tokenHash, now.toISOString());
    if (!sesi) {
      throw new GalatAplikasi(500, 'GALAT_INTERNAL', 'Gagal membuat sesi masuk.');
    }

    const profil = await this.repo.ambilProfilLengkap(pengguna.id, sesi.workspaceId);
    return { profil, tokenMentah };
  }

  async keluar(sessionId: string) {
    await this.repo.hapusSesiDenganId(sessionId);
  }

  async ambilSaya(userId: string, workspaceId: string) {
    const profil = await this.repo.ambilProfilLengkap(userId, workspaceId);
    if (!profil) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Profil pengguna tidak ditemukan.');
    }
    return profil;
  }

  async suntingSaya(userId: string, workspaceId: string, masukan: MasukanSuntingProfil) {
    await this.repo.perbaruiProfil(userId, {
      ...(masukan.name !== undefined ? { name: masukan.name } : {}),
      ...(masukan.tz !== undefined ? { tz: masukan.tz } : {}),
    });
    return this.ambilSaya(userId, workspaceId);
  }

  async eksporAkun(userId: string, workspaceId: string) {
    return this.repo.eksporDataAkun(userId, workspaceId);
  }

  async hapusAkun(userId: string) {
    const storagePaths = await this.repo.hapusAkun(userId);
    await hapusDaftarBerkasDokumen(this.documentsStorageDir, storagePaths);
  }

  async mintaResetSandi(masukan: MasukanLupaSandi) {
    const responsNetral = {
      ok: true,
      message:
        'Jika alamat email tersebut terdaftar, kami telah mengirimkan tautan untuk mengatur ulang kata sandi.',
    };

    const pengguna = await this.repo.cariPenggunaDenganEmail(masukan.email);
    if (!pengguna) {
      return responsNetral;
    }

    const now = new Date();
    const waktuTerakhir = await this.repo.ambilWaktuTokenTerbaru(pengguna.id, 'reset_password');
    if (waktuTerakhir) {
      const selisih = now.getTime() - new Date(waktuTerakhir).getTime();
      if (selisih < COOLDOWN_KIRIM_EMAIL_MS) {
        return responsNetral;
      }
    }

    const tokenMentah = buatTokenAcak(32);
    const tokenHash = hashToken(tokenMentah);
    const expiresAt = new Date(now.getTime() + MASA_BERLAKU_RESET_MS).toISOString();

    await this.repo.terbitkanTokenAuth({
      id: buatIdUnik(),
      userId: pengguna.id,
      type: 'reset_password',
      tokenHash,
      expiresAt,
      nowIso: now.toISOString(),
    });

    const url = `${this.originAplikasi}/reset-password?token=${encodeURIComponent(tokenMentah)}`;
    const pesan = buatEmailResetSandi({
      to: pengguna.email,
      nama: pengguna.name,
      url,
      berlakuMenit: MASA_BERLAKU_RESET_MENIT,
    });

    await kirimEmail(pesan, this.emailConfig, {
      fetchFn: this.fetchEmail,
      logger: this.logger,
    });

    return responsNetral;
  }

  async resetSandi(masukan: MasukanResetSandi) {
    const nowIso = new Date().toISOString();
    const tokenHash = hashToken(masukan.token);
    const hasil = await this.repo.konsumsiTokenAuthAtomik(tokenHash, 'reset_password', nowIso);

    if (!hasil) {
      throw new GalatAplikasi(
        400,
        'TOKEN_TIDAK_VALID',
        'Tautan atur ulang kata sandi tidak valid atau sudah kedaluwarsa.',
      );
    }

    const passwordHash = await hashKataSandi(masukan.password);
    await this.repo.perbaruiSandiDanCabutSesi(hasil.userId, passwordHash);

    const pengguna = await this.repo.cariPenggunaDenganId(hasil.userId);
    if (pengguna) {
      try {
        await kirimEmail(
          buatEmailKonfirmasiSandiDiubah({
            to: pengguna.email,
            nama: pengguna.name,
            waktuTeks: formatWaktuWib(nowIso),
          }),
          this.emailConfig,
          {
            fetchFn: this.fetchEmail,
            logger: this.logger,
          },
        );
      } catch {
        this.logger?.warn(
          { event: 'email_konfirmasi_sandi_gagal' },
          'Gagal mengirim email konfirmasi perubahan kata sandi.',
        );
      }
    }

    return {
      ok: true,
      message: 'Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru Anda.',
    };
  }

  async verifikasiEmail(masukan: MasukanVerifikasiEmail) {
    const nowIso = new Date().toISOString();
    const tokenHash = hashToken(masukan.token);
    const hasil = await this.repo.konsumsiTokenAuthAtomik(tokenHash, 'verify_email', nowIso);

    if (!hasil) {
      throw new GalatAplikasi(
        400,
        'TOKEN_TIDAK_VALID',
        'Tautan verifikasi email tidak valid atau sudah kedaluwarsa.',
      );
    }

    await this.repo.tandaiEmailTerverifikasi(hasil.userId, nowIso);

    return {
      ok: true,
      emailVerified: true,
      message: 'Alamat email Anda berhasil diverifikasi.',
    };
  }

  async ubahSandi(userId: string, currentSessionId: string, masukan: MasukanUbahSandi) {
    const pengguna = await this.repo.cariPenggunaDenganId(userId);
    if (!pengguna) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Akun pengguna tidak ditemukan.');
    }

    const cocok = await verifikasiKataSandi(masukan.current_password, pengguna.password_hash);
    if (!cocok) {
      throw new GalatAplikasi(400, 'SANDI_LAMA_SALAH', 'Kata sandi saat ini tidak sesuai.');
    }

    const passwordHash = await hashKataSandi(masukan.new_password);
    if (masukan.revoke_other_sessions) {
      await this.repo.perbaruiSandiDanCabutSesiLain(userId, passwordHash, currentSessionId);
    } else {
      await this.repo.perbaruiSandi(userId, passwordHash);
    }

    const nowIso = new Date().toISOString();
    try {
      await kirimEmail(
        buatEmailKonfirmasiSandiDiubah({
          to: pengguna.email,
          nama: pengguna.name,
          waktuTeks: formatWaktuWib(nowIso),
        }),
        this.emailConfig,
        {
          fetchFn: this.fetchEmail,
          logger: this.logger,
        },
      );
    } catch {
      this.logger?.warn(
        { event: 'email_konfirmasi_sandi_gagal' },
        'Gagal mengirim email konfirmasi perubahan kata sandi.',
      );
    }

    return {
      ok: true,
      message: masukan.revoke_other_sessions
        ? 'Kata sandi berhasil diperbarui dan sesi di perangkat lain telah dikeluarkan.'
        : 'Kata sandi berhasil diperbarui.',
    };
  }

  async kirimUlangVerifikasi(masukan: MasukanKirimUlangVerifikasi) {
    const responsNetral = {
      ok: true,
      message:
        'Jika alamat email tersebut terdaftar dan belum diverifikasi, kami telah mengirimkan tautan verifikasi baru.',
    };

    const pengguna = await this.repo.cariPenggunaDenganEmail(masukan.email);
    if (!pengguna || pengguna.email_verified_at) {
      return responsNetral;
    }

    await this.kirimEmailVerifikasiUntuk({
      id: pengguna.id,
      name: pengguna.name,
      email: pengguna.email,
    });

    return responsNetral;
  }
}
