import type { Request, Response, NextFunction } from 'express';
import { buatIdUnik } from '../infra/token.js';
import type { Pencatat } from '../infra/logger.js';

export function buatMiddlewareRequestId(pencatat: Pencatat) {
  return (req: Request, res: Response, next: NextFunction) => {
    const idPermintaan =
      typeof req.headers['x-request-id'] === 'string' && req.headers['x-request-id'].length <= 80
        ? req.headers['x-request-id']
        : buatIdUnik();

    res.setHeader('x-request-id', idPermintaan);
    const mulaiNs = process.hrtime.bigint();

    res.on('finish', () => {
      const durasiMs = Number(process.hrtime.bigint() - mulaiNs) / 1_000_000;
      pencatat.info(
        {
          requestId: idPermintaan,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Math.round(durasiMs * 100) / 100,
        },
        'permintaan_selesai',
      );
    });

    next();
  };
}
