import type { Request, Response, NextFunction } from 'express';
import { GalatAplikasi } from '../infra/error.js';
import type { Pencatat } from '../infra/logger.js';

function ambilKodeErrorPg(err: unknown): string | undefined {
  let saatIni: unknown = err;
  for (let i = 0; i < 3 && typeof saatIni === 'object' && saatIni !== null; i += 1) {
    if ('code' in saatIni && typeof (saatIni as { code?: unknown }).code === 'string') {
      return (saatIni as { code: string }).code;
    }
    saatIni = 'cause' in saatIni ? (saatIni as { cause?: unknown }).cause : undefined;
  }
  return undefined;
}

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

    const kodePg = ambilKodeErrorPg(err);
    if (kodePg === '23505') {
      return res.status(409).json({
        error: {
          code: 'DATA_SUDAH_ADA',
          message: 'Data yang sama sudah terdaftar.',
        },
      });
    }
    if (kodePg === '23503') {
      return res.status(400).json({
        error: {
          code: 'REFERENSI_TIDAK_VALID',
          message: 'Referensi data terkait tidak ditemukan atau tidak valid.',
        },
      });
    }
    if (kodePg === '22P02') {
      return res.status(400).json({
        error: {
          code: 'FORMAT_ID_TIDAK_VALID',
          message: 'Format identitas atau parameter tidak valid.',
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
