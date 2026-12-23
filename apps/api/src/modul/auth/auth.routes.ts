import { Router, type RequestHandler } from 'express';
import {
  skemaDaftar,
  skemaKirimUlangVerifikasi,
  skemaLupaSandi,
  skemaMasuk,
  skemaResetSandi,
  skemaSuntingProfil,
  skemaUbahSandi,
  skemaVerifikasiEmail,
} from '@notula/shared';
import { ambilSesiPemilik, NAMA_COOKIE_SESI } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';
import type { AuthService } from './auth.service.js';

const UMUR_COOKIE_MS = 1000 * 60 * 60 * 24 * 7;

export function buatRouterAuth(params: {
  service: AuthService;
  wajibAuth: RequestHandler;
  rateLimiterAuth: RequestHandler;
  isProduksi: boolean;
}) {
  const { service, wajibAuth, rateLimiterAuth, isProduksi } = params;
  const router = Router();

  const aturCookieSesi = (res: Parameters<RequestHandler>[1], token: string) => {
    res.cookie(NAMA_COOKIE_SESI, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduksi,
      maxAge: UMUR_COOKIE_MS,
      path: '/',
    });
  };

  router.post('/auth/register', rateLimiterAuth, async (req, res, next) => {
    try {
      const masukan = validasiPayload(skemaDaftar, req.body);
      const { profil, tokenMentah, requiresVerification } = await service.daftar(masukan);
      if (tokenMentah) {
        aturCookieSesi(res, tokenMentah);
      }
      res.status(201).json({ ...profil, requiresVerification });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/login', rateLimiterAuth, async (req, res, next) => {
    try {
      const masukan = validasiPayload(skemaMasuk, req.body);
      const { profil, tokenMentah } = await service.masuk(masukan);
      aturCookieSesi(res, tokenMentah);
      res.json(profil);
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/forgot-password', rateLimiterAuth, async (req, res, next) => {
    try {
      const masukan = validasiPayload(skemaLupaSandi, req.body);
      res.json(await service.mintaResetSandi(masukan));
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/reset-password', rateLimiterAuth, async (req, res, next) => {
    try {
      const masukan = validasiPayload(skemaResetSandi, req.body);
      const hasil = await service.resetSandi(masukan);
      res.clearCookie(NAMA_COOKIE_SESI, { path: '/' });
      res.json(hasil);
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/verify-email', rateLimiterAuth, async (req, res, next) => {
    try {
      const masukan = validasiPayload(skemaVerifikasiEmail, req.body);
      res.json(await service.verifikasiEmail(masukan));
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/resend-verification', rateLimiterAuth, async (req, res, next) => {
    try {
      const masukan = validasiPayload(skemaKirimUlangVerifikasi, req.body);
      res.json(await service.kirimUlangVerifikasi(masukan));
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/change-password', wajibAuth, rateLimiterAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaUbahSandi, req.body);
      res.json(await service.ubahSandi(sesi.userId, sesi.sessionId, masukan));
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/logout', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      await service.keluar(sesi.sessionId);
      res.clearCookie(NAMA_COOKIE_SESI, { path: '/' });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      res.json(await service.ambilSaya(sesi.userId, sesi.workspaceId));
    } catch (err) {
      next(err);
    }
  });

  router.patch('/me', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaSuntingProfil, req.body);
      res.json(await service.suntingSaya(sesi.userId, sesi.workspaceId, masukan));
    } catch (err) {
      next(err);
    }
  });

  router.get('/account/export.json', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const data = await service.eksporAkun(sesi.userId, sesi.workspaceId);
      res.setHeader('Content-Disposition', 'attachment; filename="notula-ekspor-akun.json"');
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/account', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      await service.hapusAkun(sesi.userId);
      res.clearCookie(NAMA_COOKIE_SESI, { path: '/' });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
