import type { Request, Response, NextFunction } from 'express';
import { GalatAplikasi } from '../infra/error.js';
import { hashToken } from '../infra/token.js';
import type { AuthRepository } from '../modul/auth/auth.repository.js';

export const NAMA_COOKIE_SESI = 'notula_session';

export interface SesiPemilikAktif {
  sessionId: string;
  userId: string;
  workspaceId: string;
  email: string;
  name: string;
  tz: string;
}

export function buatMiddlewareAuth(authRepo: AuthRepository) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const tokenMentah =
        typeof req.cookies?.[NAMA_COOKIE_SESI] === 'string' ? req.cookies[NAMA_COOKIE_SESI] : '';

      if (!tokenMentah) {
        return next(
          new GalatAplikasi(401, 'TIDAK_TERAUTENTIKASI', 'Silakan masuk terlebih dahulu.'),
        );
      }

      const tokenHash = hashToken(tokenMentah);
      const sesi = await authRepo.cariSesiAktifDenganHash(tokenHash, new Date().toISOString());
      if (!sesi) {
        return next(
          new GalatAplikasi(401, 'TIDAK_TERAUTENTIKASI', 'Sesi tidak valid atau telah berakhir.'),
        );
      }

      req.sesiPemilik = sesi;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function ambilSesiPemilik(req: Request): SesiPemilikAktif {
  if (!req.sesiPemilik) {
    throw new GalatAplikasi(401, 'TIDAK_TERAUTENTIKASI', 'Silakan masuk terlebih dahulu.');
  }
  return req.sesiPemilik;
}
