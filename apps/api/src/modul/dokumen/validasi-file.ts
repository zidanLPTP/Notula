import fs from 'node:fs/promises';
import path from 'node:path';
import type { MIME_DOKUMEN_DIIZINKAN } from '@notula/shared';
import { GalatAplikasi } from '../../infra/error.js';

export type MimeDokumenDiizinkan = (typeof MIME_DOKUMEN_DIIZINKAN)[number];

export interface DimensiGambar {
  width: number;
  height: number;
}

const POLA_NAMA_AMAN = /[^a-zA-Z0-9._-]+/g;

export function sanitasiNamaBerkas(mentah: string): string {
  const dasar = path.basename(mentah.replaceAll('\\', '/')).trim();
  const bersih = dasar.replace(POLA_NAMA_AMAN, '_').replace(/^\.+/, '');
  const hasil = bersih.slice(0, 140);
  return hasil || 'dokumen';
}

export function deteksiMagicBytes(buffer: Buffer, mimeDeklarasi: MimeDokumenDiizinkan): boolean {
  if (buffer.length === 0) return false;

  if (mimeDeklarasi === 'application/pdf') {
    return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (mimeDeklarasi === 'image/png') {
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    return buffer.length >= 8 && buffer.subarray(0, 8).equals(sig);
  }
  if (mimeDeklarasi === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeDeklarasi === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  // Untuk text/plain, text/markdown, text/csv: tolak byte biner NUL (0x00).
  const batasCek = Math.min(buffer.length, 4096);
  for (let i = 0; i < batasCek; i += 1) {
    if (buffer[i] === 0x00) {
      return false;
    }
  }
  return true;
}

export function decodeBase64Berkas(dataBase64: string, maxBytes: number): Buffer {
  const bersih = dataBase64.includes(',') ? (dataBase64.split(',').pop() ?? '') : dataBase64;
  const estimasiBytes = Math.floor((bersih.length * 3) / 4);
  if (estimasiBytes > maxBytes + 16) {
    throw new GalatAplikasi(
      413,
      'MUATAN_TERLALU_BESAR',
      `Ukuran berkas melebihi batas maksimum ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    );
  }

  const buffer = Buffer.from(bersih, 'base64');
  if (buffer.length === 0) {
    throw new GalatAplikasi(400, 'VALIDASI_GAGAL', 'Isi berkas tidak valid atau kosong.');
  }
  if (buffer.length > maxBytes) {
    throw new GalatAplikasi(
      413,
      'MUATAN_TERLALU_BESAR',
      `Ukuran berkas melebihi batas maksimum ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    );
  }
  return buffer;
}

function bacaDimensiJpeg(buffer: Buffer): DimensiGambar | null {
  let i = 2;
  while (i + 9 < buffer.length && buffer[i] === 0xff) {
    const marker = buffer[i + 1]!;
    const len = buffer.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) {
      return {
        height: buffer.readUInt16BE(i + 5),
        width: buffer.readUInt16BE(i + 7),
      };
    }
    if (len < 2) break;
    i += 2 + len;
  }
  return null;
}

export function bacaDimensiGambar(buffer: Buffer, mime: MimeDokumenDiizinkan): DimensiGambar | null {
  if (mime === 'image/png' && buffer.length >= 24) {
    return {
      width: buffer.readUInt32BE(16),
      height: buffer.readUInt32BE(20),
    };
  }
  if (mime === 'image/jpeg' && buffer.length >= 4) {
    return bacaDimensiJpeg(buffer);
  }
  if (mime === 'image/webp' && buffer.length >= 30 && buffer.subarray(12, 16).toString('ascii') === 'VP8X') {
    return {
      width: 1 + buffer.readUIntLE(24, 3),
      height: 1 + buffer.readUIntLE(27, 3),
    };
  }
  return null;
}

export function pastikanJalurAman(baseDir: string, relativeName: string): string {
  const rootAbs = path.resolve(baseDir);
  const targetAbs = path.resolve(rootAbs, path.basename(relativeName));
  if (!targetAbs.startsWith(`${rootAbs}${path.sep}`)) {
    throw new GalatAplikasi(400, 'VALIDASI_GAGAL', 'Jalur penyimpanan berkas tidak valid.');
  }
  return targetAbs;
}

export async function hapusDaftarBerkasDokumen(
  baseDir: string,
  storagePaths: ReadonlyArray<string | null | undefined>,
): Promise<void> {
  for (const rel of storagePaths) {
    if (!rel) continue;
    try {
      const target = pastikanJalurAman(baseDir, rel);
      await fs.unlink(target);
    } catch {
      // Non-fatal: abaikan bila berkas fisik sudah tidak ada di disk.
    }
  }
}
