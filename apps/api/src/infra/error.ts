export type KodeGalat =
  | 'VALIDASI_GAGAL'
  | 'TIDAK_TERAUTENTIKASI'
  | 'DILARANG'
  | 'CSRF_TIDAK_VALID'
  | 'TIDAK_DITEMUKAN'
  | 'DUPLIKAT'
  | 'EMAIL_TERDAFTAR'
  | 'EMAIL_BELUM_TERVERIFIKASI'
  | 'TOKEN_TIDAK_VALID'
  | 'KREDENSIAL_SALAH'
  | 'SANDI_LAMA_SALAH'
  | 'MUATAN_TERLALU_BESAR'
  | 'SSRF_DITOLAK'
  | 'STT_BELUM_DIATUR'
  | 'LAYANAN_STT_GAGAL'
  | 'TERLALU_BANYAK_PERMINTAAN'
  | 'GALAT_INTERNAL';

export class GalatAplikasi extends Error {
  readonly statusHttp: number;
  readonly kode: KodeGalat;
  readonly rincian?: unknown;

  constructor(statusHttp: number, kode: KodeGalat, pesan: string, rincian?: unknown) {
    super(pesan);
    this.statusHttp = statusHttp;
    this.kode = kode;
    this.rincian = rincian;
  }
}
