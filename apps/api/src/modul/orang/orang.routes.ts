import { Router, type RequestHandler } from 'express';
import { skemaBuatOrang, skemaSuntingOrang } from '@notula/shared';
import { ambilSesiPemilik } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';
import type { OrangService } from './orang.service.js';

export function buatRouterOrang(service: OrangService, wajibAuth: RequestHandler) {
  const router = Router();
  router.use(wajibAuth);

  router.get('/projects/:projectId/people', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      res.json({ people: await service.daftar(sesi.workspaceId, String(req.params.projectId)) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects/:projectId/people', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaBuatOrang, req.body);
      res.status(201).json({
        person: await service.buat(sesi.workspaceId, String(req.params.projectId), masukan),
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/projects/:projectId/people/:personId', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaSuntingOrang, req.body);
      res.json({
        person: await service.sunting(
          sesi.workspaceId,
          String(req.params.projectId),
          String(req.params.personId),
          masukan,
        ),
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/projects/:projectId/people/:personId', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      await service.hapus(
        sesi.workspaceId,
        String(req.params.projectId),
        String(req.params.personId),
      );
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
