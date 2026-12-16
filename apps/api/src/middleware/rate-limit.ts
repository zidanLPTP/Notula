import rateLimit from 'express-rate-limit';

export function buatRateLimiterAuth(aktif: boolean = true) {
  return rateLimit({
    windowMs: 60_000,
    max: aktif ? 20 : 1000,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'TERLALU_BANYAK_PERMINTAAN',
          message: 'Terlalu banyak percobaan masuk. Tunggu satu menit lalu coba lagi.',
        },
      });
    },
  });
}

export function buatRateLimiterSumber(aktif: boolean = true) {
  return rateLimit({
    windowMs: 60_000,
    max: aktif ? 30 : 1000,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'TERLALU_BANYAK_PERMINTAAN',
          message:
            'Terlalu banyak unggahan sumber dalam satu menit. Tunggu sebentar lalu coba lagi.',
        },
      });
    },
  });
}

export function buatRateLimiterTamu(aktif: boolean = true) {
  return rateLimit({
    windowMs: 60_000,
    max: aktif ? 60 : 1000,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'TERLALU_BANYAK_PERMINTAAN',
          message: 'Terlalu banyak permintaan pada tautan berbagi. Tunggu sebentar lalu coba lagi.',
        },
      });
    },
  });
}
