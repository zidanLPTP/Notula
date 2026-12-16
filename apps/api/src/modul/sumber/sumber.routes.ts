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

  router.get('/projects/:projectId/sources', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const sources = service.daftarPerProyek(sesi.workspaceId, String(req.params.projectId));
    res.json({ sources });
  });

  router.post('/projects/:projectId/sources', rateLimiterSumber, (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const masukan = validasiPayload(skemaBuatSumber, req.body);
    const hasil = service.buatSumber({
      workspaceId: sesi.workspaceId,
      userId: sesi.userId,
      tz: sesi.tz,
      projectId: String(req.params.projectId),
      masukan,
    });
    res.status(201).json(hasil);
  });

  router.get('/sources/:id', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const detail = service.ambilDetail(sesi.workspaceId, String(req.params.id));
    res.json(detail);
  });

  router.post('/sources/:id/reprocess', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const detail = service.prosesUlang({
      workspaceId: sesi.workspaceId,
      sourceId: String(req.params.id),
      tz: sesi.tz,
    });
    res.json(detail);
  });

  router.delete('/sources/:id/raw', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const source = service.hapusTeksMentah(sesi.workspaceId, String(req.params.id));
    res.json({ source });
  });

  return router;
}
