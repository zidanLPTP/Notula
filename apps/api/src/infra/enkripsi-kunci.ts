import crypto from 'node:crypto';

function turunkanKunci32Byte(encryptionKey: string): Buffer {
  if (/^[0-9a-fA-F]{64}$/.test(encryptionKey)) {
    return Buffer.from(encryptionKey, 'hex');
  }
  return crypto.createHash('sha256').update(encryptionKey, 'utf8').digest();
}

/**
 * Mengenkripsi kunci API dengan AES-256-GCM dan random IV 12-byte baru per penyimpanan.
 * Format keluaran: v1:<iv_b64>:<tag_b64>:<ciphertext_b64>.
 */
export function enkripsiKunciApi(plaintext: string, encryptionKey: string): string {
  const kunci = turunkanKunci32Byte(encryptionKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', kunci, iv, { authTagLength: 16 });
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Mendekripsi payload AES-256-GCM berformat v1:<iv>:<tag>:<cipher>.
 */
export function dekripsiKunciApi(payload: string, encryptionKey: string): string {
  const bagian = payload.split(':');
  if (bagian.length !== 4 || bagian[0] !== 'v1') {
    throw new Error('Format kunci terenkripsi tidak valid.');
  }
  const kunci = turunkanKunci32Byte(encryptionKey);
  const iv = Buffer.from(bagian[1]!, 'base64');
  const tag = Buffer.from(bagian[2]!, 'base64');
  const ciphertext = Buffer.from(bagian[3]!, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', kunci, iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}
