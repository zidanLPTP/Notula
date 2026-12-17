import { Router, type RequestHandler } from 'express';
import { skemaBuatProyek, skemaSuntingProyek } from '@notula/shared';
import { ambilSesiPemilik } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';
import type { ProyekService } from './proyek.service.js';

export function buatRouterProyek(service: ProyekService, wajibAuth: RequestHandler) {
  const router = Router();
  router.use(wajibAuth);

  router.get('/projects', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      res.json({ projects: await service.daftar(sesi.workspaceId) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/projects/archived', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      res.json({ projects: await service.daftarArsip(sesi.workspaceId) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaBuatProyek, req.body);
      const proyek = await service.buat(sesi.workspaceId, masukan);
      res.status(201).json({ project: proyek });
    } catch (err) {
      next(err);
    }
  });

  router.get('/projects/:id', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const proyek = await service.ambilDetail(sesi.workspaceId, String(req.params.id));
      res.json({ project: proyek });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/projects/:id', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaSuntingProyek, req.body);
      const proyek = await service.sunting(sesi.workspaceId, String(req.params.id), masukan);
      res.json({ project: proyek });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/projects/:id', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      await service.arsipkan(sesi.workspaceId, String(req.params.id));
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects/:id/restore', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const proyek = await service.pulihkan(sesi.workspaceId, String(req.params.id));
      res.json({ project: proyek });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/projects/:id/permanent', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      await service.hapusPermanen(sesi.workspaceId, String(req.params.id));
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
