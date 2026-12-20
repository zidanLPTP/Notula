import { Router, type RequestHandler } from 'express';
import {
  skemaSimpanPengaturanPemeriksaan,
  skemaTambahPenyediaPemeriksaan,
  skemaUbahPenyediaPemeriksaan,
} from '@notula/shared';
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

  router.get('/settings/processing/providers', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const providers = await repo.daftarPenyedia(sesi.workspaceId);
      res.json({ providers });
    } catch (err) {
      next(err);
    }
  });

  router.post('/settings/processing/providers', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaTambahPenyediaPemeriksaan, req.body);
      const provider = await repo.tambahPenyedia(sesi.workspaceId, masukan, env);
      res.status(201).json({ provider });
    } catch (err) {
      next(err);
    }
  });

  router.put('/settings/processing/providers/:id', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaUbahPenyediaPemeriksaan, req.body);
      const provider = await repo.ubahPenyedia(sesi.workspaceId, String(req.params.id), masukan, env);
      res.json({ provider });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/settings/processing/providers/:id', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      await repo.hapusPenyedia(sesi.workspaceId, String(req.params.id));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  router.post('/settings/processing/providers/:id/reset', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const provider = await repo.resetPenyedia(sesi.workspaceId, String(req.params.id));
      res.json({ provider });
    } catch (err) {
      next(err);
    }
  });

  router.post('/settings/processing/providers/:id/test', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const result = await repo.tesPenyedia(sesi.workspaceId, String(req.params.id), env);
      res.json({ result });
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
