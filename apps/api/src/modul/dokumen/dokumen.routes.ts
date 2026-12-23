import express, { Router, type RequestHandler } from 'express';
import { skemaUnggahDokumen } from '@notula/shared';
import { ambilSesiPemilik } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';
import type { DokumenService } from './dokumen.service.js';

export function buatRouterDokumen(params: {
  service: DokumenService;
  wajibAuth: RequestHandler;
  rateLimiterSumber: RequestHandler;
  maxDocMb: number;
}): Router {
  const { service, wajibAuth, rateLimiterSumber, maxDocMb } = params;
  const router = Router();
  const parserDocJson = express.json({ limit: `${Math.ceil(maxDocMb * 1.5)}mb` });

  router.get('/projects/:projectId/documents', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const documents = await service.daftarDokumen(sesi.workspaceId, String(req.params.projectId));
      res.json({ documents });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/projects/:projectId/documents',
    wajibAuth,
    rateLimiterSumber,
    parserDocJson,
    async (req, res, next) => {
      try {
        const sesi = ambilSesiPemilik(req);
        const masukan = validasiPayload(skemaUnggahDokumen, req.body);
        const detail = await service.unggahDokumen(
          sesi.workspaceId,
          String(req.params.projectId),
          masukan,
        );
        res.status(201).json(detail);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/projects/:projectId/documents/:docId', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const detail = await service.detailDokumen(
        sesi.workspaceId,
        String(req.params.projectId),
        String(req.params.docId),
      );
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/projects/:projectId/documents/:docId/reprocess',
    wajibAuth,
    rateLimiterSumber,
    async (req, res, next) => {
      try {
        const sesi = ambilSesiPemilik(req);
        const detail = await service.prosesUlangDokumen(
          sesi.workspaceId,
          String(req.params.projectId),
          String(req.params.docId),
        );
        res.json(detail);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete('/projects/:projectId/documents/:docId', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      await service.hapusDokumen(
        sesi.workspaceId,
        String(req.params.projectId),
        String(req.params.docId),
      );
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
