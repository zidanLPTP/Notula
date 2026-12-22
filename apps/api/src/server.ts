import { buatAplikasi } from './app.js';
import { muatKonfigurasi } from './config/env.js';
import { bukaBasisData } from './db/client.js';

const env = muatKonfigurasi();
const koneksiDb = await bukaBasisData({
  databaseUrl: env.DATABASE_URL,
  poolMax: env.DB_POOL_MAX,
  idleTimeoutMs: env.DB_IDLE_TIMEOUT_MS,
  schema: env.DB_SCHEMA,
  ssl: env.DATABASE_SSL,
  sslCa: env.DATABASE_SSL_CA,
});
const { app, pencatat, worker } = buatAplikasi(koneksiDb, env);

const host = env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1';
const server = app.listen(env.PORT, host, () => {
  pencatat.info({ port: env.PORT, host, env: env.NODE_ENV }, 'server_api_siap');
});

function matikanDenganRapi(sinyal: string) {
  pencatat.info({ sinyal }, 'mematikan_server');
  server.close(() => {
    void worker
      .berhenti()
      .finally(() => koneksiDb.tutup())
      .finally(() => {
        process.exit(0);
      });
  });
}

process.on('SIGINT', () => matikanDenganRapi('SIGINT'));
process.on('SIGTERM', () => matikanDenganRapi('SIGTERM'));
