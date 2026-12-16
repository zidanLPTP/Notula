import type { z } from 'zod';
import { GalatAplikasi } from '../infra/error.js';

export function validasiPayload<T>(skema: z.ZodType<T>, masukan: unknown): T {
  const hasil = skema.safeParse(masukan);
  if (!hasil.success) {
    throw new GalatAplikasi(400, 'VALIDASI_GAGAL', 'Data masukan tidak valid.', {
      issues: hasil.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      })),
    });
  }
  return hasil.data;
}
