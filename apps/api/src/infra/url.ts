/**
 * Menghapus seluruh karakter garis miring ('/') di akhir teks tanpa regex backtracking.
 */
export function hapusSlashAkhir(nilai: string): string {
  let akhir = nilai.length;
  while (akhir > 0 && nilai[akhir - 1] === '/') {
    akhir -= 1;
  }
  return akhir === nilai.length ? nilai : nilai.slice(0, akhir);
}
