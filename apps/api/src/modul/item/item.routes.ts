import { Router, type RequestHandler } from 'express';
import {
  skemaAksiMassalItem,
  skemaBuatItemManual,
  skemaFilterItem,
  skemaGabungItem,
  skemaSuntingItem,
} from '@notula/shared';
import { ambilSesiPemilik } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';
import type { ItemService } from './item.service.js';

export function buatRouterItem(service: ItemService, wajibAuth: RequestHandler): Router {
  const router = Router();
  router.use(wajibAuth);

  router.get('/items', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const filter = validasiPayload(skemaFilterItem, req.query);
    const items = service.daftar(sesi.workspaceId, filter);
    res.json({ items });
  });

  router.post('/items', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const masukan = validasiPayload(skemaBuatItemManual, req.body);
    const detail = service.buatManual({
      workspaceId: sesi.workspaceId,
      actorLabel: sesi.name,
      masukan,
    });
    res.status(201).json(detail);
  });

  router.post('/items/bulk', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const masukan = validasiPayload(skemaAksiMassalItem, req.body);
    const items = service.aksiMassal(sesi.workspaceId, sesi.name, masukan);
    res.json({ items });
  });

  router.get('/items/:id', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const detail = service.ambilDetail(sesi.workspaceId, String(req.params.id));
    res.json(detail);
  });

  router.patch('/items/:id', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const masukan = validasiPayload(skemaSuntingItem, req.body);
    const detail = service.sunting({
      workspaceId: sesi.workspaceId,
      actorLabel: sesi.name,
      itemId: String(req.params.id),
      masukan,
    });
    res.json(detail);
  });

  router.post('/items/:id/merge', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const masukan = validasiPayload(skemaGabungItem, req.body);
    const detail = service.gabung(
      sesi.workspaceId,
      sesi.name,
      String(req.params.id),
      masukan.target_item_id,
      masukan.overrides,
    );
    res.json(detail);
  });

  router.post('/items/:id/unmerge', (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const detail = service.pisah(sesi.workspaceId, sesi.name, String(req.params.id));
    res.json(detail);
  });

  return router;
}
