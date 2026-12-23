import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const skemaEnv = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://postgres:postgres@127.0.0.1:5432/notula'),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  DB_IDLE_TIMEOUT_MS: z.coerce.number().int().min(1000).max(300000).default(30000),
  DATABASE_SSL: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),
  DATABASE_SSL_CA: z.string().trim().optional().default(''),
  DB_SCHEMA: z
    .string()
    .regex(
      /^[a-z_][a-z0-9_]{0,62}$/,
      'DB_SCHEMA hanya boleh berisi huruf kecil, angka, dan underscore, serta diawali huruf atau underscore',
    )
    .optional(),
  SESSION_SECRET: z
    .string()
    .min(32, 'SESSION_SECRET minimal 32 karakter')
    .default('dev-notula-session-secret-ganti-di-produksi-32-chars'),
  ENCRYPTION_KEY: z
    .string()
    .min(32)
    .default('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
  CORS_ORIGIN: z.string().default('http://127.0.0.1:5173,http://localhost:5173'),
  TRUST_PROXY: z.string().default('false'),
  WORKER_ENABLED: z
    .string()
    .default('true')
    .transform((v) => v !== 'false'),
  UPLOAD_MAX_TEXT_KB: z.coerce.number().int().min(1).max(10240).default(1024),
  UPLOAD_MAX_AUDIO_MB: z.coerce.number().int().min(1).max(100).default(25),
  UPLOAD_MAX_DOC_MB: z.coerce.number().int().min(1).max(50).default(10),
  UPLOAD_MAX_PDF_PAGES: z.coerce.number().int().min(1).max(500).default(100),
  DOCUMENTS_STORAGE_DIR: z.string().trim().optional().default('./data/documents'),
  RAG_SERVICE_URL: z.string().trim().optional().default(''),
  ALLOW_LOCAL_LLM_URL: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),
  LLM_BASE_URL: z.string().trim().optional().default(''),
  LLM_MODEL: z.string().trim().optional().default(''),
  LLM_API_KEY: z.string().trim().optional().default(''),
  RESEND_API_KEY: z.string().trim().optional().default(''),
  EMAIL_FROM: z.string().trim().optional().default(''),
  EMAIL_REPLY_TO: z.string().trim().optional().default(''),
  APP_URL: z.string().trim().optional().default(''),
  AUTH_REQUIRE_EMAIL_VERIFICATION: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),
  API_DOCS_ENABLED: z
    .string()
    .default('true')
    .transform((v) => v !== 'false'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export type KonfigurasiEnv = z.infer<typeof skemaEnv>;

export function muatKonfigurasi(sumber: NodeJS.ProcessEnv = process.env): KonfigurasiEnv {
  if (
    sumber === process.env &&
    process.env.NODE_ENV !== 'test' &&
    typeof process.loadEnvFile === 'function'
  ) {
    const folderIni = path.dirname(fileURLToPath(import.meta.url));
    const kandidatEnv = [
      path.resolve(process.cwd(), '.env'),
      path.resolve(folderIni, '../../../../.env'),
    ];
    for (const berkasEnv of kandidatEnv) {
      if (fs.existsSync(berkasEnv)) {
        process.loadEnvFile(berkasEnv);
        break;
      }
    }
  }
  if (sumber.NODE_ENV === 'production') {
    const kurang: string[] = [];
    if (!sumber.SESSION_SECRET?.trim()) {
      kurang.push('SESSION_SECRET wajib diisi eksplisit di produksi');
    }
    if (!sumber.ENCRYPTION_KEY?.trim()) {
      kurang.push('ENCRYPTION_KEY wajib diisi eksplisit di produksi');
    }
    if (kurang.length > 0) {
      throw new Error(`Konfigurasi lingkungan produksi tidak valid: ${kurang.join('; ')}`);
    }
  }
  const hasil = skemaEnv.safeParse(sumber);
  if (!hasil.success) {
    const rincian = hasil.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Konfigurasi lingkungan tidak valid: ${rincian}`);
  }
  return hasil.data;
}

export function uraiTrustProxy(nilai: string): boolean | number | string {
  const bersih = nilai.trim().toLowerCase();
  if (bersih === 'false' || bersih === '') return false;
  if (bersih === 'true') return true;
  const angka = Number(bersih);
  if (Number.isInteger(angka) && angka >= 0) return angka;
  return nilai.trim();
}
