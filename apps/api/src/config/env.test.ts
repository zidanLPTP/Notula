import { describe, expect, it } from 'vitest';
import { muatKonfigurasi } from './env.js';

describe('muatKonfigurasi fail-fast produksi', () => {
  it('menolak startup produksi jika SESSION_SECRET atau ENCRYPTION_KEY kosong', () => {
    expect(() =>
      muatKonfigurasi({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/notula',
      }),
    ).toThrow(/SESSION_SECRET/);

    expect(() =>
      muatKonfigurasi({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/notula',
        SESSION_SECRET: 'a'.repeat(32),
      }),
    ).toThrow(/ENCRYPTION_KEY/);
  });

  it('menerima konfigurasi produksi bila kedua rahasia diisi valid', () => {
    const cfg = muatKonfigurasi({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/notula',
      SESSION_SECRET: 'a'.repeat(32),
      ENCRYPTION_KEY: 'b'.repeat(32),
    });
    expect(cfg.NODE_ENV).toBe('production');
    expect(cfg.SESSION_SECRET).toHaveLength(32);
    expect(cfg.ENCRYPTION_KEY).toHaveLength(32);
  });

  it('tetap mengizinkan default dev dan test tanpa mengisi rahasia manual', () => {
    expect(muatKonfigurasi({ NODE_ENV: 'test' }).NODE_ENV).toBe('test');
    expect(muatKonfigurasi({ NODE_ENV: 'development' }).NODE_ENV).toBe('development');
  });
});
