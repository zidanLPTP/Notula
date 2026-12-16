import crypto from 'node:crypto';

interface EntriCache<T> {
  nilai: T;
  etag: string;
  kedaluwarsaMs: number;
}

export class CacheLruMemori {
  private readonly peta = new Map<string, EntriCache<unknown>>();

  constructor(
    private readonly maksEntri: number = 250,
    private readonly ttlMs: number = 30_000,
  ) {}

  ambil<T>(kunci: string): { nilai: T; etag: string } | null {
    const entri = this.peta.get(kunci);
    if (!entri) return null;
    if (Date.now() > entri.kedaluwarsaMs) {
      this.peta.delete(kunci);
      return null;
    }
    // Segarkan posisi LRU
    this.peta.delete(kunci);
    this.peta.set(kunci, entri);
    return { nilai: entri.nilai as T, etag: entri.etag };
  }

  simpan<T>(kunci: string, nilai: T): { nilai: T; etag: string } {
    if (this.peta.has(kunci)) {
      this.peta.delete(kunci);
    } else if (this.peta.size >= this.maksEntri) {
      const tertua = this.peta.keys().next().value;
      if (tertua !== undefined) {
        this.peta.delete(tertua);
      }
    }
    const json = JSON.stringify(nilai);
    const hash = crypto.createHash('sha256').update(json).digest('base64url').slice(0, 16);
    const etag = `"${hash}"`;
    this.peta.set(kunci, {
      nilai,
      etag,
      kedaluwarsaMs: Date.now() + this.ttlMs,
    });
    return { nilai, etag };
  }

  hapusAwalan(awalan: string): void {
    for (const kunci of this.peta.keys()) {
      if (kunci.startsWith(awalan)) {
        this.peta.delete(kunci);
      }
    }
  }

  bersihkan(): void {
    this.peta.clear();
  }
}
