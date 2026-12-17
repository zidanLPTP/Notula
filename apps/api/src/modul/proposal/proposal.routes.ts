import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { STATUS_PROPOSAL, skemaTerimaProposal } from '@notula/shared';
import { ambilSesiPemilik } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';
import type { ProposalService } from './proposal.service.js';

const skemaQueryProposal = z.object({
  status: z.enum(STATUS_PROPOSAL).optional(),
});

export function buatRouterProposal(service: ProposalService, wajibAuth: RequestHandler): Router {
  const router = Router();
  router.use(wajibAuth);

  router.get('/projects/:projectId/proposals', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const query = validasiPayload(skemaQueryProposal, req.query);
      const proposals = await service.daftarPerProyek(
        sesi.workspaceId,
        String(req.params.projectId),
        query.status,
      );
      res.json({ proposals });
    } catch (err) {
      next(err);
    }
  });

  router.post('/proposals/:id/accept', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const masukan = validasiPayload(skemaTerimaProposal, req.body ?? {});
      const proposal = await service.terima(
        sesi.workspaceId,
        sesi.name,
        String(req.params.id),
        masukan.overrides,
      );
      res.json({ proposal });
    } catch (err) {
      next(err);
    }
  });

  router.post('/proposals/:id/dismiss', async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const proposal = await service.abaikan(sesi.workspaceId, String(req.params.id));
      res.json({ proposal });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
