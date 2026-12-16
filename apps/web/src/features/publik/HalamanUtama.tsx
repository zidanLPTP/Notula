import {
  ArrowRight,
  CalendarBlank,
  ChatCircleText,
  Check,
  FileAudio,
  FileText,
  GitMerge,
  Kanban,
  ListBullets,
  ShieldCheck,
} from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import chatHeroSvg from '../../aset/chat-hero.svg';
import { DemoAlurNotula } from '../../components/DemoAlurNotula.js';
import { MerekNotula } from '../../components/MerekNotula.js';
import { TombolTema } from '../../components/TombolTema.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanUtama() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="border-b border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="font-display text-2xl font-semibold tracking-tight text-[var(--text)]"
          >
            <MerekNotula />
          </Link>

          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-6 text-sm text-[var(--text-muted)] md:flex"
          >
            <a href="#dua-sumber" className="hover:text-[var(--text)]">
              {TEKS_UI.publik.tautanAlur}
            </a>
            <a href="#sorotan-fitur" className="hover:text-[var(--text)]">
              {TEKS_UI.publik.tautanRuang}
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <TombolTema />
            <Link
              to="/register"
              className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
            >
              {TEKS_UI.publik.ctaCoba}
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* 1. Hero (dipertahankan seperti biasa) */}
        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
          <div className="lg:col-span-6">
            <h1 className="font-display text-4xl leading-tight font-medium tracking-tight text-[var(--text)] sm:text-5xl">
              {TEKS_UI.publik.heroJudulSebelum}
              <em className="italic">{TEKS_UI.publik.heroJudulAksen}</em>
              {TEKS_UI.publik.heroJudulSesudah}
              <em className="font-display italic">
                {TEKS_UI.publik.heroJudulMerek}
                <span className="text-[var(--brand-dot)]">.</span>
              </em>
            </h1>
            <p className="mt-5 max-w-[54ch] text-base leading-relaxed text-[var(--text-muted)]">
              {TEKS_UI.publik.heroSubjudul}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--action)] px-5 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
              >
                <span>{TEKS_UI.publik.ctaUtama}</span>
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <img
              src={chatHeroSvg}
              alt="Pratinjau percakapan tim yang diubah menjadi tindak lanjut di Notula"
              className="w-full"
            />
          </div>
        </section>

        {/* 2. Dua Sumber Masukan, Satu Alur Kerja (Teks & Rekaman Suara) */}
        <section
          id="dua-sumber"
          className="border-t border-[var(--border)] bg-[var(--surface-2)] py-14 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text)] sm:text-3xl">
                {TEKS_UI.publik.duaSumberJudul}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                {TEKS_UI.publik.duaSumberSubjudul}
              </p>
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <article className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)]">
                      <FileText size={20} />
                    </span>
                    <span className="font-mono-notula rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] text-[var(--text-muted)]">
                      {TEKS_UI.publik.sumberTeksFormat}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-[var(--text)]">
                    {TEKS_UI.publik.sumberTeksJudul}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                    {TEKS_UI.publik.sumberTeksIsi}
                  </p>
                </div>

                <div className="mt-5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2 text-[var(--text-muted)]">
                    <span>&ldquo;...dikumpulkan Jumat depan jam 10&rdquo;</span>
                    <span className="font-mono-notula shrink-0 rounded bg-[var(--highlight)] px-2 py-0.5 font-medium text-[var(--highlight-ink)]">
                      Jum, 25 Des · 10.00
                    </span>
                  </div>
                </div>
              </article>

              <article className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)]">
                      <FileAudio size={20} />
                    </span>
                    <span className="font-mono-notula rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] text-[var(--text-muted)]">
                      {TEKS_UI.publik.sumberSuaraFormat}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-[var(--text)]">
                    {TEKS_UI.publik.sumberSuaraJudul}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                    {TEKS_UI.publik.sumberSuaraIsi}
                  </p>
                </div>

                <div className="mt-5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-notula text-[var(--text-muted)]">
                      00:08 · Pratinjau Transkrip
                    </span>
                    <span className="rounded bg-[var(--success-soft)] px-2 py-0.5 font-medium text-[var(--success)]">
                      Siap disunting sebelum ekstrak
                    </span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 3. Demo Alur 4 Langkah (dipertahankan tanpa diubah) */}
        <section id="alur-kerja" className="border-t border-[var(--border)] bg-[var(--bg)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <DemoAlurNotula />
          </div>
        </section>

        {/* 4. Sorotan Fitur Utama dengan Pratinjau Antarmuka (4 blok bergantian) */}
        <section
          id="sorotan-fitur"
          className="border-t border-[var(--border)] bg-[var(--surface-2)] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl space-y-16 px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text)] sm:text-3xl">
                {TEKS_UI.publik.sorotanJudul}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                {TEKS_UI.publik.sorotanSubjudul}
              </p>
            </div>

            {/* Blok 1: Meja Koreksi & Usulan Gabung Sisi-ke-Sisi */}
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text-muted)]">
                  <GitMerge size={14} />
                  <span>Meja Koreksi</span>
                </span>
                <h3 className="text-xl font-semibold text-[var(--text)]">
                  {TEKS_UI.publik.sorotan1Judul}
                </h3>
                <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                  {TEKS_UI.publik.sorotan1Isi}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-7">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-xs">
                    <div className="font-mono-notula text-[11px] text-[var(--text-muted)]">
                      Item Papan · #NTL-001
                    </div>
                    <div className="mt-1.5 font-semibold text-[var(--text)]">
                      Kumpulkan revisi tabel lampiran
                    </div>
                    <div className="mt-2 text-[var(--text-muted)]">PJ: Bowo · Besok, 10.00</div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-3.5 text-xs">
                    <div className="font-mono-notula text-[11px] text-[var(--text-muted)]">
                      Kutipan Sumber · #002
                    </div>
                    <div className="mt-1.5 rounded bg-[var(--highlight)] px-2 py-1 text-[var(--highlight-ink)]">
                      &ldquo;Revisi lampiran dikumpulkan besok pukul 10.00 WIB&rdquo;
                    </div>
                    <div className="mt-2.5 flex justify-end gap-2">
                      <span className="rounded border border-[var(--border)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]">
                        Pertahankan lama
                      </span>
                      <span className="rounded bg-[var(--action)] px-2 py-0.5 text-[11px] font-medium text-[var(--action-contrast)]">
                        Gabungkan
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Blok 2: Satu Data, Tiga Tampilan + Kalender Universal */}
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="order-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:order-1 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                  <div className="flex gap-1.5 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--action)] px-2.5 py-1 font-medium text-[var(--action-contrast)]">
                      <Kanban size={13} />
                      <span>Papan</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[var(--text-muted)]">
                      <CalendarBlank size={13} />
                      <span>Kalender</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[var(--text-muted)]">
                      <ListBullets size={13} />
                      <span>Daftar</span>
                    </span>
                  </div>
                  <span className="font-mono-notula text-[11px] text-[var(--text-muted)]">
                    Kalender Universal
                  </span>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-3 text-xs">
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2.5">
                    <div className="font-mono-notula text-[10px] text-[var(--text-muted)]">
                      Sen, 21 Des
                    </div>
                    <div className="mt-1.5 rounded bg-[var(--proj-laut-soft)] px-2 py-1 font-medium text-[var(--proj-laut)]">
                      Seminar KP · Cek aula
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2.5">
                    <div className="font-mono-notula text-[10px] text-[var(--text-muted)]">
                      Rab, 23 Des
                    </div>
                    <div className="mt-1.5 rounded bg-[var(--proj-toska-soft)] px-2 py-1 font-medium text-[var(--proj-toska)]">
                      Skripsi · Revisi Bab 4
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2.5">
                    <div className="font-mono-notula text-[10px] text-[var(--text-muted)]">
                      Jum, 25 Des
                    </div>
                    <div className="mt-1.5 rounded bg-[var(--proj-kayu-soft)] px-2 py-1 font-medium text-[var(--proj-kayu)]">
                      Sprint · Demo final
                    </div>
                  </div>
                </div>
              </div>
              <div className="order-1 space-y-3 lg:order-2 lg:col-span-5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text-muted)]">
                  <CalendarBlank size={14} />
                  <span>Multi-View & Kalender</span>
                </span>
                <h3 className="text-xl font-semibold text-[var(--text)]">
                  {TEKS_UI.publik.sorotan2Judul}
                </h3>
                <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                  {TEKS_UI.publik.sorotan2Isi}
                </p>
              </div>
            </div>

            {/* Blok 3: Tanya Proyek Berbukti Kutipan */}
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text-muted)]">
                  <ChatCircleText size={14} />
                  <span>Tanya Proyek</span>
                </span>
                <h3 className="text-xl font-semibold text-[var(--text)]">
                  {TEKS_UI.publik.sorotan3Judul}
                </h3>
                <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                  {TEKS_UI.publik.sorotan3Isi}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-7">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text)]">
                  Siapa yang bertugas memeriksa proyektor aula?
                </div>
                <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-notula rounded bg-[var(--surface)] px-2 py-0.5 font-semibold text-[var(--text)]">
                      #001 · Notulen Logistik
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-[var(--info)]">
                      <span>Lihat sumber</span>
                      <ArrowRight size={12} />
                    </span>
                  </div>
                  <p className="mt-2 leading-relaxed text-[var(--text)]">
                    &ldquo;Budi: Tolong Rina cek proyektor aula besok pagi sebelum acara.&rdquo;
                  </p>
                </div>
              </div>
            </div>

            {/* Blok 4: Privasi Terkendali & Retensi Otomatis */}
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="order-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:order-1 lg:col-span-7">
                <div className="text-xs font-medium text-[var(--text)]">
                  Kebijakan penyimpanan naskah mentah
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
                  <span className="rounded-lg border border-[var(--border-strong)] bg-[var(--action)] px-3 py-2 text-center font-medium text-[var(--action-contrast)]">
                    Hapus langsung
                  </span>
                  <span className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-center text-[var(--text-muted)]">
                    Simpan 7 hari
                  </span>
                  <span className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-center text-[var(--text-muted)]">
                    Simpan 30 hari
                  </span>
                  <span className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-center text-[var(--text-muted)]">
                    Pertahankan
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-[var(--success)] bg-[var(--success-soft)] px-3 py-2 text-xs text-[var(--success)]">
                  <Check size={14} weight="bold" />
                  <span>
                    Naskah mentah bersih dari pencarian, item tugas dan kutipan singkat tetap aman.
                  </span>
                </div>
              </div>
              <div className="order-1 space-y-3 lg:order-2 lg:col-span-5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text-muted)]">
                  <ShieldCheck size={14} />
                  <span>Kendali Privasi</span>
                </span>
                <h3 className="text-xl font-semibold text-[var(--text)]">
                  {TEKS_UI.publik.sorotan4Judul}
                </h3>
                <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                  {TEKS_UI.publik.sorotan4Isi}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Perbandingan yang Sepadan (Apple-to-Apples) + Posisi Produk */}
        <section className="border-t border-[var(--border)] bg-[var(--bg)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl space-y-14 px-4 sm:px-6">
            <div>
              <div className="max-w-2xl">
                <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text)] sm:text-3xl">
                  {TEKS_UI.publik.tabelBandingJudul}
                </h2>
                <p className="mt-2 text-sm text-[var(--text-muted)] sm:text-base">
                  {TEKS_UI.publik.tabelBandingSubjudul}
                </p>
              </div>

              <div className="mt-8 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--text)]">
                      <th className="px-4 py-3.5">{TEKS_UI.publik.tabelBandingKolom[0]}</th>
                      <th className="px-4 py-3.5 text-[var(--text-muted)]">
                        {TEKS_UI.publik.tabelBandingKolom[1]}
                      </th>
                      <th className="px-4 py-3.5 text-[var(--text-muted)]">
                        {TEKS_UI.publik.tabelBandingKolom[2]}
                      </th>
                      <th className="border-l border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 font-display text-base">
                        Notula<span className="text-[var(--brand-dot)]">.</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {TEKS_UI.publik.tabelBandingBaris.map((baris) => (
                      <tr key={baris.aspek} className="align-top">
                        <th scope="row" className="px-4 py-3.5 font-medium text-[var(--text)]">
                          {baris.aspek}
                        </th>
                        <td className="px-4 py-3.5 text-[var(--text-muted)]">{baris.manual}</td>
                        <td className="px-4 py-3.5 text-[var(--text-muted)]">{baris.bot}</td>
                        <td className="border-l border-[var(--border)] bg-[var(--surface-2)]/50 px-4 py-3.5 font-medium text-[var(--text)]">
                          {baris.notula}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="border-t border-[var(--border)] pt-12">
              <h2 className="text-xl font-semibold text-[var(--text)]">
                {TEKS_UI.publik.bandingJudul}
              </h2>
              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <article className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
                  <h3 className="text-base font-semibold text-[var(--text)]">
                    {TEKS_UI.publik.bandingCatatanJudul}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                    {TEKS_UI.publik.bandingCatatanIsi}
                  </p>
                </article>
                <article className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-6">
                  <h3 className="font-display text-lg font-semibold text-[var(--text)]">
                    Notula<span className="text-[var(--brand-dot)]">.</span>
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                    {TEKS_UI.publik.bandingNotulaIsi}
                  </p>
                </article>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--bg)] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[var(--text-muted)] sm:px-6">
          <span>{TEKS_UI.publik.footerHak}</span>
          <div className="flex items-center gap-5">
            <Link to="/privacy" className="hover:text-[var(--text)]">
              {TEKS_UI.publik.footerPrivasi}
            </Link>
            <a href="/api/docs" className="hover:text-[var(--text)]">
              {TEKS_UI.publik.footerDocs}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
