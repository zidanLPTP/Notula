import { Router, type RequestHandler } from 'express';
import { skemaBuatOrang, skemaSuntingOrang } from '@notula/shared';
import { ambilSesiPemilik } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';
import type { OrangService } from './orang.service.js';

export function buatRouterOrang(service: OrangService, wajibAuth: RequestHandler) {
  const router = Router();
  router.use(wajibAuth);

  router.get('/people', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    res.json({ people: service.daftar(sesi.workspaceId) });
  });

  router.post('/people', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const masukan = validasiPayload(skemaBuatOrang, req.body);
    res.status(201).json({ person: service.buat(sesi.workspaceId, masukan) });
  });

  router.patch('/people/:id', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const masukan = validasiPayload(skemaSuntingOrang, req.body);
    res.json({ person: service.sunting(sesi.workspaceId, String(req.params.id), masukan) });
  });

  router.delete('/people/:id', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    service.hapus(sesi.workspaceId, String(req.params.id));
    res.status(204).end();
  });

  return router;
}
