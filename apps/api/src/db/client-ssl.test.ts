import { describe, expect, it } from 'vitest';
import { buatOpsiSslPg } from './client.js';

describe('buatOpsiSslPg', () => {
  it('mengembalikan undefined secara bawaan saat DATABASE_SSL nonaktif', () => {
    expect(buatOpsiSslPg({})).toBeUndefined();
    expect(buatOpsiSslPg({ ssl: false })).toBeUndefined();
  });

  it('mengaktifkan verifikasi sertifikat ketat saat DATABASE_SSL=true', () => {
    expect(buatOpsiSslPg({ ssl: true })).toEqual({ rejectUnauthorized: true });
  });

  it('memetakan CA kustom dan mengonversi newline escaped saat DATABASE_SSL_CA diisi', () => {
    const opsi = buatOpsiSslPg({
      ssl: true,
      sslCa: '-----BEGIN CERTIFICATE-----\\nABC\\n-----END CERTIFICATE-----',
    });
    expect(opsi).toEqual({
      rejectUnauthorized: true,
      ca: '-----BEGIN CERTIFICATE-----\nABC\n-----END CERTIFICATE-----',
    });
  });
});
