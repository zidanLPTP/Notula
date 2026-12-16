import express, { Router, type RequestHandler } from 'express';
import { skemaSttTranskripsiInput } from '@notula/shared';
import type { SttService } from './stt.service.js';

export function buatRouterStt(
  sttService: SttService,
  wajibAuth: RequestHandler,
  rateLimiterSumber: RequestHandler,
  batasAudioMb: number,
): Router {
  const router = Router();
  // Base64 audio (~1.37x ukuran biner) membutuhkan batas JSON khusus rute ini saja.
  const batasJsonMb = Math.ceil(batasAudioMb * 1.5);
  const parserAudioJson = express.json({ limit: `${batasJsonMb}mb` });

  router.post(
    '/stt/transcribe',
    wajibAuth,
    rateLimiterSumber,
    parserAudioJson,
    async (req, res, next) => {
      try {
        const input = skemaSttTranskripsiInput.parse(req.body);
        const hasil = await sttService.transkripsiEksternal(req.sesiPemilik!.workspaceId, input);
        res.json(hasil);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
