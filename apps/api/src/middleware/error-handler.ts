import type { Request, Response, NextFunction } from 'express';
import { GalatAplikasi } from '../infra/error.js';
import type { Pencatat } from '../infra/logger.js';

export function buatPenanganGalat(pencatat: Pencatat) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof GalatAplikasi) {
      return res.status(err.statusHttp).json({
        error: {
          code: err.kode,
          message: err.message,
          ...(err.rincian !== undefined ? { details: err.rincian } : {}),
        },
      });
    }

    if (
      typeof err === 'object' &&
      err !== null &&
      (('type' in err && err.type === 'entity.too.large') ||
        ('status' in err && err.status === 413))
    ) {
      return res.status(413).json({
        error: {
          code: 'MUATAN_TERLALU_BESAR',
          message: 'Ukuran berkas atau isi catatan melebihi batas maksimal yang diizinkan.',
        },
      });
    }

    const pesan = err instanceof Error ? err.message : 'Kesalahan tidak diketahui';
    pencatat.error({ path: req.path, method: req.method, pesan }, 'galat_tak_terduga');

    return res.status(500).json({
      error: {
        code: 'GALAT_INTERNAL',
        message: 'Terjadi gangguan pada server. Silakan coba beberapa saat lagi.',
      },
    });
  };
}
