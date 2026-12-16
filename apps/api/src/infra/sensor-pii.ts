const REGEX_EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const REGEX_TELEPON = /(?:\+?\d[\d\s-]{7,16}\d)/g;

/**
 * Menyensor nomor telepon (mis. kontak tak tersimpan WhatsApp) dan alamat email
 * sebelum dikirim ke tamu atau layanan eksternal.
 */
export function sensorPiiTeks(teks: string | null | undefined): string {
  if (!teks) return '';
  return teks.replace(REGEX_EMAIL, '[email disamarkan]').replace(REGEX_TELEPON, (cocok) => {
    const digit = cocok.replace(/\D/g, '');
    if (digit.length < 9 || digit.length > 15) return cocok;
    return '[nomor disamarkan]';
  });
}
