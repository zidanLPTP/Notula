import crypto from 'node:crypto';

export function buatIdUnik(): string {
  return crypto.randomUUID();
}

export function buatTokenAcak(jumlahByte: number = 32): string {
  return crypto.randomBytes(jumlahByte).toString('base64url');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export function bandingkanAman(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
