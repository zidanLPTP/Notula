const NAMA_CACHE = 'notula-suara-model-v1';
const NAMA_IDB = 'notula-stt-idb';
const NAMA_STORE = 'model-weights';

async function simpanKeIndexedDb(kunci: string, data: ArrayBuffer): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.open(NAMA_IDB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(NAMA_STORE)) {
        req.result.createObjectStore(NAMA_STORE);
      }
    };
    req.onsuccess = () => {
      const tx = req.result.transaction(NAMA_STORE, 'readwrite');
      tx.objectStore(NAMA_STORE).put(data, kunci);
      tx.oncomplete = () => {
        req.result.close();
        resolve();
      };
      tx.onerror = () => {
        req.result.close();
        reject(tx.error instanceof Error ? tx.error : new Error('Gagal menyimpan model audio ke IndexedDB.'));
      };
    };
    req.onerror = () =>
      reject(req.error instanceof Error ? req.error : new Error('Gagal membuka penyimpanan IndexedDB.'));
  });
}

async function bacaDariIndexedDb(kunci: string): Promise<ArrayBuffer | null> {
  if (typeof indexedDB === 'undefined') return null;
  return new Promise<ArrayBuffer | null>((resolve) => {
    const req = indexedDB.open(NAMA_IDB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(NAMA_STORE)) {
        req.result.createObjectStore(NAMA_STORE);
      }
    };
    req.onsuccess = () => {
      const tx = req.result.transaction(NAMA_STORE, 'readonly');
      const getReq = tx.objectStore(NAMA_STORE).get(kunci);
      getReq.onsuccess = () => {
        req.result.close();
        resolve(getReq.result instanceof ArrayBuffer ? getReq.result : null);
      };
      getReq.onerror = () => {
        req.result.close();
        resolve(null);
      };
    };
    req.onerror = () => resolve(null);
  });
}

/**
 * Mengambil bobot model suara satu kali lalu menyimpannya di Cache Storage
 * (atau IndexedDB sebagai cadangan).
 */
export async function muatAtauCacheModelAudio(
  urlModel: string,
  opsi?: {
    signal?: AbortSignal;
    onProgress?: (persen: number) => void;
    fetchImpl?: typeof fetch;
  },
): Promise<ArrayBuffer | null> {
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(NAMA_CACHE);
      const cocok = await cache.match(urlModel);
      if (cocok) {
        opsi?.onProgress?.(100);
        return cocok.arrayBuffer();
      }
    } catch {
      // Lanjutkan ke IndexedDB atau jaringan bila Cache Storage tidak tersedia.
    }
  }

  const dariIdb = await bacaDariIndexedDb(urlModel);
  if (dariIdb) {
    opsi?.onProgress?.(100);
    return dariIdb;
  }

  const fetchFn = opsi?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') return null;

  const res = await fetchFn(urlModel, { signal: opsi?.signal });
  if (!res.ok) return null;

  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('text/html')) {
    return null;
  }

  const cloneUntukCache = typeof res.clone === 'function' ? res.clone() : null;
  const buf = await res.arrayBuffer();
  opsi?.onProgress?.(100);

  if (typeof caches !== 'undefined' && cloneUntukCache) {
    try {
      const cache = await caches.open(NAMA_CACHE);
      await cache.put(urlModel, cloneUntukCache);
      return buf;
    } catch {
      // Abaikan dan simpan di IndexedDB.
    }
  }

  await simpanKeIndexedDb(urlModel, buf).catch(() => undefined);
  return buf;
}

export async function hapusCacheModelAudio(urlModel?: string): Promise<void> {
  if (typeof caches !== 'undefined') {
    if (urlModel) {
      const cache = await caches.open(NAMA_CACHE);
      await cache.delete(urlModel);
    } else {
      await caches.delete(NAMA_CACHE);
    }
  }
  if (typeof indexedDB !== 'undefined') {
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(NAMA_IDB);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  }
}
