import { Router, type RequestHandler } from 'express';
import { skemaTanyaProyekInput } from '@notula/shared';
import { ambilSesiPemilik } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';
import type { TanyaService } from './tanya.service.js';

export function buatRouterTanya(opsi: {
  service: TanyaService;
  wajibAuth: RequestHandler;
  rateLimiterSumber: RequestHandler;
}): Router {
  const router = Router();

  router.post(
    '/projects/:projectId/ask',
    opsi.wajibAuth,
    opsi.rateLimiterSumber,
    async (req, res, next) => {
      try {
        const sesi = ambilSesiPemilik(req);
        const input = validasiPayload(skemaTanyaProyekInput, req.body);
        const hasil = await opsi.service.tanyaProyek(
          sesi.workspaceId,
          String(req.params.projectId),
          input,
        );
        res.json(hasil);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
