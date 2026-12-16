import pino from 'pino';

export function buatLogger(tingkat: string = 'info') {
  return pino({
    level: tingkat,
    redact: {
      paths: [
        'req.headers.cookie',
        'req.headers.authorization',
        'req.headers["x-csrf-token"]',
        'res.headers["set-cookie"]',
      ],
      censor: '[DIRAHASIAKAN]',
    },
  });
}

export type Pencatat = ReturnType<typeof buatLogger>;
