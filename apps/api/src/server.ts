import { buatAplikasi } from './app.js';
import { muatKonfigurasi } from './config/env.js';
import { bukaBasisData } from './db/client.js';

const env = muatKonfigurasi();
const koneksiDb = bukaBasisData(env.DATABASE_PATH);
const { app, pencatat, worker } = buatAplikasi(koneksiDb, env);

const server = app.listen(env.PORT, '127.0.0.1', () => {
  pencatat.info({ port: env.PORT, env: env.NODE_ENV }, 'server_api_siap');
});

function matikanDenganRapi(sinyal: string) {
  pencatat.info({ sinyal }, 'mematikan_server');
  server.close(() => {
    void worker.berhenti().finally(() => {
      koneksiDb.tutup();
      process.exit(0);
    });
  });
}

process.on('SIGINT', () => matikanDenganRapi('SIGINT'));
process.on('SIGTERM', () => matikanDenganRapi('SIGTERM'));
