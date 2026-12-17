/**
 * Membaca nilai kolom JSONB/JSON secara aman baik berupa objek langsung maupun string.
 */
export function bacaJsonKolom<T>(nilai: unknown, fallback: T): T {
  if (nilai === null || nilai === undefined) return fallback;
  if (typeof nilai === 'string') {
    try {
      return JSON.parse(nilai) as T;
    } catch {
      return fallback;
    }
  }
  return nilai as T;
}
