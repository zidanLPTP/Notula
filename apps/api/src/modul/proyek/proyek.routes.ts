import { Router, type RequestHandler } from 'express';
import { skemaBuatProyek, skemaSuntingProyek } from '@notula/shared';
import { ambilSesiPemilik } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';
import type { ProyekService } from './proyek.service.js';

export function buatRouterProyek(service: ProyekService, wajibAuth: RequestHandler) {
  const router = Router();
  router.use(wajibAuth);

  router.get('/projects', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    res.json({ projects: service.daftar(sesi.workspaceId) });
  });

  router.post('/projects', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const masukan = validasiPayload(skemaBuatProyek, req.body);
    const proyek = service.buat(sesi.workspaceId, masukan);
    res.status(201).json({ project: proyek });
  });

  router.get('/projects/:id', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const proyek = service.ambilDetail(sesi.workspaceId, String(req.params.id));
    res.json({ project: proyek });
  });

  router.patch('/projects/:id', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const masukan = validasiPayload(skemaSuntingProyek, req.body);
    const proyek = service.sunting(sesi.workspaceId, String(req.params.id), masukan);
    res.json({ project: proyek });
  });

  router.delete('/projects/:id', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    service.arsipkan(sesi.workspaceId, String(req.params.id));
    res.status(204).end();
  });

  return router;
}
