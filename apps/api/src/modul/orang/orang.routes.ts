import { Router, type RequestHandler } from 'express';
import { skemaBuatOrang, skemaSuntingOrang } from '@notula/shared';
import { ambilSesiPemilik } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';
import type { OrangService } from './orang.service.js';

export function buatRouterOrang(service: OrangService, wajibAuth: RequestHandler) {
  const router = Router();
  router.use(wajibAuth);

  router.get('/people', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      res.json({ people: await service.daftar(sesi.workspaceId) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/people', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaBuatOrang, req.body);
      res.status(201).json({ person: await service.buat(sesi.workspaceId, masukan) });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/people/:id', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaSuntingOrang, req.body);
      res.json({
        person: await service.sunting(sesi.workspaceId, String(req.params.id), masukan),
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/people/:id', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      await service.hapus(sesi.workspaceId, String(req.params.id));
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
