import crypto from 'node:crypto';
import argon2 from 'argon2';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

/**
 * Meng-hash kata sandi menggunakan argon2id sebagai standar utama, dengan fallback
 * aman crypto.scrypt apabila modul native gagal dimuat di suatu lingkungan.
 */
export async function hashKataSandi(kataSandi: string): Promise<string> {
  try {
    return await argon2.hash(kataSandi, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  } catch {
    return hashScrypt(kataSandi);
  }
}

export function hashScrypt(kataSandi: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('base64url');
    crypto.scrypt(
      kataSandi,
      salt,
      SCRYPT_KEYLEN,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (err, derivedKey) => {
        if (err) return reject(err);
        resolve(
          `$scrypt$N=${SCRYPT_N},r=${SCRYPT_R},p=${SCRYPT_P}$${salt}$${derivedKey.toString('base64url')}`,
        );
      },
    );
  });
}

/**
 * Memverifikasi kata sandi terhadap hash berpenanda algoritma ($argon2id$ atau $scrypt$).
 */
export async function verifikasiKataSandi(kataSandi: string, tersimpan: string): Promise<boolean> {
  if (tersimpan.startsWith('$argon2')) {
    try {
      return await argon2.verify(tersimpan, kataSandi);
    } catch {
      return false;
    }
  }

  if (tersimpan.startsWith('$scrypt$')) {
    const bagian = tersimpan.split('$');
    // Format: ['', 'scrypt', 'N=...,r=...,p=...', '<salt>', '<hash>']
    if (bagian.length !== 5) return false;
    const paramStr = bagian[2] ?? '';
    const salt = bagian[3] ?? '';
    const hashB64 = bagian[4] ?? '';
    const nMatch = /N=(\d+)/.exec(paramStr);
    const rMatch = /r=(\d+)/.exec(paramStr);
    const pMatch = /p=(\d+)/.exec(paramStr);
    const N = nMatch ? Number(nMatch[1]) : SCRYPT_N;
    const r = rMatch ? Number(rMatch[1]) : SCRYPT_R;
    const p = pMatch ? Number(pMatch[1]) : SCRYPT_P;
    const kunciTersimpan = Buffer.from(hashB64, 'base64url');

    return new Promise((resolve) => {
      crypto.scrypt(kataSandi, salt, kunciTersimpan.length, { N, r, p }, (err, turunan) => {
        if (err || turunan.length !== kunciTersimpan.length) return resolve(false);
        resolve(crypto.timingSafeEqual(turunan, kunciTersimpan));
      });
    });
  }

  return false;
}
