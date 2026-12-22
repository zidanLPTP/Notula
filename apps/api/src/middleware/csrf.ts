import type { Request, Response, NextFunction } from 'express';
import { GalatAplikasi } from '../infra/error.js';
import { bandingkanAman, buatTokenAcak } from '../infra/token.js';

export const NAMA_COOKIE_CSRF = 'notula_csrf';
const METODE_AMAN = new Set(['GET', 'HEAD', 'OPTIONS']);
const RUTE_BEBAS_CSRF = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
  '/api/v1/auth/verify-email',
  '/api/v1/auth/resend-verification',
]);

export function buatHandlerTokenCsrf(isProduksi: boolean) {
  return (_req: Request, res: Response) => {
    const tokenCsrf = buatTokenAcak(24);
    res.cookie(NAMA_COOKIE_CSRF, tokenCsrf, {
      httpOnly: false,
      sameSite: 'lax',
      secure: isProduksi,
      path: '/',
    });
    res.json({ csrfToken: tokenCsrf });
  };
}

/**
 * Validasi Double-Submit Cookie untuk seluruh mutasi pemilik (/api/v1/*).
 * Rute /auth/login, /auth/register, dan kelak mutasi capability-token /shared/:token dikecualikan.
 */
export function validasiCsrf(req: Request, _res: Response, next: NextFunction) {
  if (METODE_AMAN.has(req.method)) return next();

  const jalur = req.originalUrl.split('?')[0] ?? req.path;
  if (RUTE_BEBAS_CSRF.has(jalur)) return next();
  // Mutasi tamu melalui capability token 256-bit di URL dikecualikan dari CSRF Double-Submit Cookie.
  if (req.method === 'PATCH' && /^\/api\/v1\/shared\/[^/]+\/items\/[^/]+$/.test(jalur)) {
    return next();
  }

  const tokenCookie =
    typeof req.cookies?.[NAMA_COOKIE_CSRF] === 'string' ? req.cookies[NAMA_COOKIE_CSRF] : '';
  const headerCsrf = req.headers['x-csrf-token'];
  const tokenHeader = typeof headerCsrf === 'string' ? headerCsrf : '';

  if (!tokenCookie || !tokenHeader || !bandingkanAman(tokenCookie, tokenHeader)) {
    return next(
      new GalatAplikasi(
        403,
        'CSRF_TIDAK_VALID',
        'Token keamanan permintaan tidak valid atau kedaluwarsa.',
      ),
    );
  }

  return next();
}
