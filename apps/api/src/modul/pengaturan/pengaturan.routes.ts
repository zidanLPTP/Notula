import { Router, type RequestHandler } from 'express';
import { skemaSimpanPengaturanPemeriksaan } from '@notula/shared';
import type { KonfigurasiEnv } from '../../config/env.js';
import { ambilSesiPemilik } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';
import type { PengaturanRepository } from './pengaturan.repository.js';

export function buatRouterPengaturan(opsi: {
  repo: PengaturanRepository;
  env: KonfigurasiEnv;
  wajibAuth: RequestHandler;
}): Router {
  const { repo, env, wajibAuth } = opsi;
  const router = Router();

  router.get('/settings/processing', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const settings = await repo.ambilPengaturan(sesi.workspaceId);
      res.json({ settings });
    } catch (err) {
      next(err);
    }
  });

  router.put('/settings/processing', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaSimpanPengaturanPemeriksaan, req.body);
      const settings = await repo.simpanPengaturan(sesi.workspaceId, masukan, env);
      res.json({ settings });
    } catch (err) {
      next(err);
    }
  });

  router.get('/usage', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const usage = await repo.ambilKuota(sesi.workspaceId);
      res.json({ usage });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
