import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import type { KoneksiBasisData, OpsiBasisData } from '../../db/client.js';
import { AntreanRepository } from './antrean.repository.js';
import { eksekusiJob, type OpsiLapis1Worker } from './pekerja-ekstraksi.js';

const FOLDER_INI = path.dirname(fileURLToPath(import.meta.url));
const EXT_INI = path.extname(fileURLToPath(import.meta.url));

export class PengelolaWorker {
  private worker: Worker | null = null;
  private readonly antreanRepo: AntreanRepository;
  private counterPesan = 0;
  private readonly tungguTick = new Map<string, (diproses: number) => void>();

  constructor(
    private readonly koneksiDb: KoneksiBasisData,
    private readonly dbConfig: OpsiBasisData,
    private readonly enabled: boolean,
    private readonly opsiLapis1?: OpsiLapis1Worker,
  ) {
    this.antreanRepo = new AntreanRepository(koneksiDb.db, koneksiDb.pool);
  }

  async mulai(): Promise<void> {
    await this.antreanRepo.pulihkanJobBerjalanSaatStartup();

    if (!this.enabled) {
      return;
    }

    const berkasWorker = path.join(FOLDER_INI, `worker.thread${EXT_INI}`);
    if (EXT_INI === '.ts') {
      const workerUrl = pathToFileURL(berkasWorker).href;
      const bootstrap = `
        import('tsx/esm/api').then(async ({ register }) => {
          register();
          await import(${JSON.stringify(workerUrl)});
        });
      `;
      this.worker = new Worker(bootstrap, {
        eval: true,
        workerData: { dbConfig: this.dbConfig, opsiLapis1: this.opsiLapis1 },
      });
    } else {
      this.worker = new Worker(berkasWorker, {
        workerData: { dbConfig: this.dbConfig, opsiLapis1: this.opsiLapis1 },
      });
    }

    this.worker.on('message', (pesan: { type?: string; requestId?: string; diproses?: number }) => {
      if (pesan?.type === 'tick_done' && pesan.requestId) {
        const resolve = this.tungguTick.get(pesan.requestId);
        if (resolve) {
          this.tungguTick.delete(pesan.requestId);
          resolve(pesan.diproses ?? 0);
        }
      }
    });
  }

  bangunkan(): void {
    if (!this.worker) return;
    this.worker.postMessage({ type: 'tick' });
  }

  async tick(sekarangIso?: string): Promise<number> {
    if (!this.worker) {
      let total = 0;
      while (true) {
        const job = await this.antreanRepo.ambilJobBerikutnya(sekarangIso);
        if (!job) break;
        try {
          await eksekusiJob(this.koneksiDb, job, this.opsiLapis1);
          await this.antreanRepo.tandaiSelesai(job.id);
          total += 1;
        } catch (err) {
          const pesan = err instanceof Error ? err.message : 'Galat pemrosesan job';
          await this.antreanRepo.tandaiGagalDenganRetry(job.id, pesan, job.attempts);
        }
      }
      return total;
    }

    const requestId = `tick-${++this.counterPesan}`;
    return new Promise<number>((resolve) => {
      const timer = setTimeout(() => {
        this.tungguTick.delete(requestId);
        resolve(0);
      }, 15_000);

      this.tungguTick.set(requestId, (diproses) => {
        clearTimeout(timer);
        resolve(diproses);
      });

      this.worker?.postMessage({ type: 'tick', requestId });
    });
  }

  async berhenti(): Promise<void> {
    if (!this.worker) return;
    const w = this.worker;
    this.worker = null;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        void w.terminate().finally(() => resolve());
      }, 3000);
      w.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
      w.postMessage({ type: 'stop' });
    });
  }
}
