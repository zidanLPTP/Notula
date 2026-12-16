import { parentPort, workerData } from 'node:worker_threads';
import { bukaBasisData } from '../../db/client.js';
import { AntreanRepository } from './antrean.repository.js';
import { eksekusiJob } from './pekerja-ekstraksi.js';

interface DataWorker {
  dbPath: string;
}

const data = workerData as DataWorker;
const koneksiDb = bukaBasisData(data.dbPath);
const antreanRepo = new AntreanRepository(koneksiDb.db, koneksiDb.sqlite);

let sedangBerjalan = false;
let berhenti = false;

function prosesSemuaAntreanSiap(): number {
  if (sedangBerjalan || berhenti) return 0;
  sedangBerjalan = true;
  let jumlahDiproses = 0;
  try {
    while (!berhenti) {
      const job = antreanRepo.ambilJobBerikutnya();
      if (!job) break;
      try {
        eksekusiJob(koneksiDb, job);
        antreanRepo.tandaiSelesai(job.id);
        jumlahDiproses += 1;
      } catch (err) {
        const pesan = err instanceof Error ? err.message : 'Galat pemrosesan job';
        antreanRepo.tandaiGagalDenganRetry(job.id, pesan, job.attempts);
      }
    }
  } finally {
    sedangBerjalan = false;
  }
  return jumlahDiproses;
}

const interval = setInterval(() => {
  prosesSemuaAntreanSiap();
}, 400);

parentPort?.on('message', (pesan: { type?: string; requestId?: string }) => {
  if (pesan?.type === 'tick') {
    const diproses = prosesSemuaAntreanSiap();
    parentPort?.postMessage({ type: 'tick_done', requestId: pesan.requestId, diproses });
    return;
  }
  if (pesan?.type === 'stop') {
    berhenti = true;
    clearInterval(interval);
    koneksiDb.tutup();
    parentPort?.postMessage({ type: 'stopped' });
    process.exit(0);
  }
});

parentPort?.postMessage({ type: 'ready' });
