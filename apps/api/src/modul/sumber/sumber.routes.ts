import { Router, type RequestHandler } from 'express';
import { skemaBuatSumber } from '@notula/shared';
import { ambilSesiPemilik } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';
import type { SumberService } from './sumber.service.js';

export function buatRouterSumber(opsi: {
  service: SumberService;
  wajibAuth: RequestHandler;
  rateLimiterSumber: RequestHandler;
}) {
  const { service, wajibAuth, rateLimiterSumber } = opsi;
  const router = Router();
  router.use(wajibAuth);

  router.get('/projects/:projectId/sources', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const sources = await service.daftarPerProyek(sesi.workspaceId, String(req.params.projectId));
      res.json({ sources });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects/:projectId/sources', rateLimiterSumber, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaBuatSumber, req.body);
      const hasil = await service.buatSumber({
        workspaceId: sesi.workspaceId,
        userId: sesi.userId,
        tz: sesi.tz,
        projectId: String(req.params.projectId),
        masukan,
      });
      res.status(201).json(hasil);
    } catch (err) {
      next(err);
    }
  });

  router.get('/sources/:id', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const detail = await service.ambilDetail(sesi.workspaceId, String(req.params.id));
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post('/sources/:id/reprocess', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const detail = await service.prosesUlang({
        workspaceId: sesi.workspaceId,
        sourceId: String(req.params.id),
        tz: sesi.tz,
      });
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/sources/:id/raw', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const source = await service.hapusTeksMentah(sesi.workspaceId, String(req.params.id));
      res.json({ source });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
