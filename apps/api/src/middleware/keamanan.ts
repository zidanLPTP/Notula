import cors from 'cors';
import helmet from 'helmet';
import type { Express, Request, Response, NextFunction } from 'express';
import type { KonfigurasiEnv } from '../config/env.js';

export function pasangMiddlewareKeamanan(app: Express, env: KonfigurasiEnv): void {
  const daftarOrigin = env.CORS_ORIGIN.split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || daftarOrigin.includes(origin)) {
          return cb(null, true);
        }
        return cb(null, false);
      },
      credentials: true,
    }),
  );

  // Header keamanan global dengan CSP ketat untuk aplikasi utama.
  const helmAplikasi = helmet({
    referrerPolicy: { policy: 'no-referrer' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  });

  // Pengecualian CSP khusus halaman referensi API agar bundel UI Scalar dapat dimuat.
  const helmDocsApi = helmet({
    referrerPolicy: { policy: 'no-referrer' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://cdn.jsdelivr.net',
          'https://fonts.googleapis.com',
        ],
        fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com', 'https://cdn.jsdelivr.net'],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  });

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api/docs')) {
      return helmDocsApi(req, res, next);
    }
    return helmAplikasi(req, res, next);
  });

  // Mencegah proxy bersama menyimpan data pemilik maupun tamu.
  app.use('/api/v1', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'private, no-cache');
    next();
  });
}
