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

  router.get('/items', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const filter = validasiPayload(skemaFilterItem, req.query);
      const items = await service.daftar(sesi.workspaceId, filter);
      res.json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.post('/items', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaBuatItemManual, req.body);
      const detail = await service.buatManual({
        workspaceId: sesi.workspaceId,
        actorLabel: sesi.name,
        masukan,
      });
      res.status(201).json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post('/items/bulk', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaAksiMassalItem, req.body);
      const items = await service.aksiMassal(sesi.workspaceId, sesi.name, masukan);
      res.json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.get('/items/:id', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const detail = await service.ambilDetail(sesi.workspaceId, String(req.params.id));
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/items/:id', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaSuntingItem, req.body);
      const detail = await service.sunting({
        workspaceId: sesi.workspaceId,
        actorLabel: sesi.name,
        itemId: String(req.params.id),
        masukan,
      });
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post('/items/:id/merge', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaGabungItem, req.body);
      const detail = await service.gabung(
        sesi.workspaceId,
        sesi.name,
        String(req.params.id),
        masukan.target_item_id,
        masukan.overrides,
      );
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post('/items/:id/unmerge', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const detail = await service.pisah(sesi.workspaceId, sesi.name, String(req.params.id));
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
