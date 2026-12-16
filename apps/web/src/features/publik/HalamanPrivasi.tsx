import { ArrowLeft } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { TombolTema } from '../../components/TombolTema.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanPrivasi() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="border-b border-[var(--border)]">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="font-display text-xl font-semibold text-[var(--text)]">
            {TEKS_UI.merek}
          </Link>
          <TombolTema />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
        >
          <ArrowLeft size={16} />
          <span>{TEKS_UI.privasi.kembali}</span>
        </Link>

        <h1 className="mt-6 text-3xl font-semibold text-[var(--text)]">{TEKS_UI.privasi.judul}</h1>
        <p className="mt-2 text-base text-[var(--text-muted)]">{TEKS_UI.privasi.subjudul}</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[var(--text)]">
          <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-base font-semibold">1. Pemrosesan Catatan Pihak Ketiga</h2>
            <p className="mt-2 text-[var(--text-muted)]">
              Catatan diskusi atau rekaman yang kamu masukkan hanya disimpan di ruang kerja
              pribadimu. Pastikan peserta rapat mengetahui dan menyetujui pencatatan atau perekaman
              sesuai prinsip pelindungan data pribadi (UU PDP).
            </p>
          </section>

          <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-base font-semibold">
              2. Retensi Data, Penyensoran, &amp; Cadangan
            </h2>
            <p className="mt-2 text-[var(--text-muted)]">
              Teks mentah dapat dipilih agar otomatis dihapus setelah diproses atau setelah 7/30
              hari, sementara daftar tugas dan kutipan bukti singkat tetap terjaga. Salinan cadangan
              basis data dirotasi dan dihapus berkala maksimal 7–14 hari.
            </p>
          </section>

          <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-base font-semibold">3. Keamanan Akses &amp; Tautan Tamu</h2>
            <p className="mt-2 text-[var(--text-muted)]">
              Kata sandi disimpan dalam bentuk hash terenkripsi satu arah, sesi pemilik disimpan
              sebagai hash cookie aman tanpa akses skrip sisi klien, dan tautan berbagi
              menyembunyikan teks mentah penuh secara bawaan.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
