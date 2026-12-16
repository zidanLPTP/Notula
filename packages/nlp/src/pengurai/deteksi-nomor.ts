/**
 * Mendeteksi secara linear apakah label pembicara berupa nomor telepon
 * (mis. kontak tidak tersimpan pada ekspor WhatsApp: "+62 812-3456-7890" atau "08123456789").
 */
export function apakahLabelNomorTelepon(label: string | null | undefined): boolean {
  if (!label) return false;
  const bersih = label.trim();
  if (bersih.length < 7 || bersih.length > 32) return false;

  let jumlahDigit = 0;
  let adaHuruf = false;
  for (let i = 0; i < bersih.length; i += 1) {
    const ch = bersih[i]!;
    if (ch >= '0' && ch <= '9') {
      jumlahDigit += 1;
    } else if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      adaHuruf = true;
      break;
    } else if (
      ch !== '+' &&
      ch !== '-' &&
      ch !== ' ' &&
      ch !== '(' &&
      ch !== ')' &&
      ch !== '\u00A0'
    ) {
      return false;
    }
  }

  if (adaHuruf) return false;
  return jumlahDigit >= 8;
}
