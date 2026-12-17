import { parentPort, workerData } from 'node:worker_threads';
import { bukaBasisData, type OpsiBasisData } from '../../db/client.js';
import { AntreanRepository } from './antrean.repository.js';
import { eksekusiJob, type OpsiLapis1Worker } from './pekerja-ekstraksi.js';

interface DataWorker {
  dbConfig: OpsiBasisData;
  opsiLapis1?: OpsiLapis1Worker;
}

const data = workerData as DataWorker;

let janjiBerjalan: Promise<number> | null = null;
let berhenti = false;

const koneksiDb = await bukaBasisData({
  ...data.dbConfig,
  poolMax: 2,
});
const antreanRepo = new AntreanRepository(koneksiDb.db, koneksiDb.pool);

function prosesSemuaAntreanSiap(): Promise<number> {
  if (janjiBerjalan) return janjiBerjalan;
  if (berhenti) return Promise.resolve(0);

  janjiBerjalan = (async () => {
    let jumlahDiproses = 0;
    try {
      while (!berhenti) {
        const job = await antreanRepo.ambilJobBerikutnya();
        if (!job) break;
        try {
          await eksekusiJob(koneksiDb, job, data.opsiLapis1);
          await antreanRepo.tandaiSelesai(job.id);
          jumlahDiproses += 1;
        } catch (err) {
          const pesan = err instanceof Error ? err.message : 'Galat pemrosesan job';
          await antreanRepo.tandaiGagalDenganRetry(job.id, pesan, job.attempts);
        }
      }
    } finally {
      janjiBerjalan = null;
    }
    return jumlahDiproses;
  })();

  return janjiBerjalan;
}

const interval = setInterval(() => {
  void prosesSemuaAntreanSiap();
}, 400);

parentPort?.on('message', (pesan: { type?: string; requestId?: string }) => {
  if (pesan?.type === 'tick') {
    void prosesSemuaAntreanSiap().then((diproses) => {
      parentPort?.postMessage({ type: 'tick_done', requestId: pesan.requestId, diproses });
    });
    return;
  }
  if (pesan?.type === 'stop') {
    berhenti = true;
    clearInterval(interval);
    void (janjiBerjalan ?? Promise.resolve(0))
      .catch(() => 0)
      .finally(() =>
        koneksiDb.tutup().finally(() => {
          parentPort?.postMessage({ type: 'stopped' });
          process.exit(0);
        }),
      );
  }
});

parentPort?.postMessage({ type: 'ready' });
