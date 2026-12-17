import { sensorPiiTeks } from '../infra/sensor-pii.js';

export const BATAS_KARAKTER_CUPLIKAN = 600;

export function siapkanTeksAmanLlm(teks: string, redactPii: boolean): string {
  const setelahSensor = redactPii ? sensorPiiTeks(teks) : teks;
  return setelahSensor.replace(/\s+/g, ' ').trim();
}

/**
 * Menyiapkan cuplikan kecil (maks. 600 karakter) dan menyensor nomor telepon & email bila aktif.
 */
export function siapkanCuplikanLapis1(teks: string, redactPii: boolean): string {
  const ringkas = siapkanTeksAmanLlm(teks, redactPii);
  if (ringkas.length <= BATAS_KARAKTER_CUPLIKAN) return ringkas;
  return `${ringkas.slice(0, BATAS_KARAKTER_CUPLIKAN - 3)}...`;
}
