import { ArrowRight } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import chatHeroSvg from '../../aset/chat-hero.svg';
import sumberAudioSvg from '../../aset/sumber-audio.svg';
import sumberTextSvg from '../../aset/sumber-text.svg';
import tipsTextSvg from '../../aset/tips-text.svg';
import { DemoAlurNotula } from '../../components/DemoAlurNotula.js';
import { MerekNotula } from '../../components/MerekNotula.js';
import { SorotanFiturNotula } from '../../components/SorotanFiturNotula.js';
import { TeksKetik } from '../../components/TeksKetik.js';
import { TombolTema } from '../../components/TombolTema.js';
import { useMunculSaatScroll } from '../../hooks/useMunculSaatScroll.js';
import { TEKS_UI } from '../../strings/id.js';

const HERO_JUDUL_PENUH = `${TEKS_UI.publik.heroJudulSebelum}${TEKS_UI.publik.heroJudulAksen}${TEKS_UI.publik.heroJudulSesudah}${TEKS_UI.publik.heroJudulMerek}.`;

function renderHeroJudul(potongan: string) {
  const p1 = TEKS_UI.publik.heroJudulSebelum;
  const p2 = TEKS_UI.publik.heroJudulAksen;
  const p3 = TEKS_UI.publik.heroJudulSesudah;
  const p4 = `${TEKS_UI.publik.heroJudulMerek}.`;

  const b1 = p1.length;
  const b2 = b1 + p2.length;
  const b3 = b2 + p3.length;

  const s1 = potongan.slice(0, b1);
  const s2 = potongan.slice(b1, b2);
  const s3 = potongan.slice(b2, b3);
  const s4 = potongan.slice(b3, b3 + p4.length);
  const namaMerek = s4.endsWith('.') ? s4.slice(0, -1) : s4;
  const adaTitik = s4.endsWith('.');

  return (
    <>
      {s1}
      {s2 ? <em className="italic">{s2}</em> : null}
      {s3}
      {s4 ? (
        <em className="font-display italic">
          {namaMerek}
          {adaTitik ? <span className="text-[var(--brand-dot)]">.</span> : null}
        </em>
      ) : null}
    </>
  );
}

export function HalamanUtama() {
  const sDuaSumber = useMunculSaatScroll<HTMLElement>();
  const sAlurKerja = useMunculSaatScroll<HTMLElement>();
  const sSorotan = useMunculSaatScroll<HTMLElement>();
  const sBanding = useMunculSaatScroll<HTMLElement>();
  const sFaq = useMunculSaatScroll<HTMLElement>();
  const sPenutup = useMunculSaatScroll<HTMLElement>();
  const sFooter = useMunculSaatScroll<HTMLElement>();

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="notula-header-masuk border-b border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="font-display text-2xl font-semibold tracking-tight text-[var(--text)]"
          >
            <MerekNotula />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <TombolTema />
            <Link
              to="/register"
              className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] transition-[transform,background-color] duration-150 hover:bg-[var(--action-hover)] active:scale-[0.98]"
            >
              {TEKS_UI.publik.ctaCoba}
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* 1. Hero dengan efek embun (blur) & teks diketik berurutan */}
        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
          <div className="lg:col-span-6">
            <p className="font-mono-notula text-xs tracking-wide text-[var(--text-muted)]">
              <TeksKetik
                teks={TEKS_UI.publik.heroEyebrow}
                msPerKarakter={22}
                jedaAwalMs={0}
              />
            </p>
            <h1 className="notula-hero-embun mt-3 font-display text-4xl leading-tight font-medium tracking-tight text-[var(--text)] sm:text-5xl">
              <TeksKetik
                teks={HERO_JUDUL_PENUH}
                msPerKarakter={28}
                jedaAwalMs={380}
                renderTeks={renderHeroJudul}
              />
            </h1>
            <p className="mt-5 max-w-[54ch] text-base leading-relaxed text-[var(--text-muted)]">
              <TeksKetik
                teks={TEKS_UI.publik.heroSubjudul}
                msPerKarakter={12}
                jedaAwalMs={1150}
              />
            </p>
            <div
              className="notula-hero-embun mt-8 flex flex-wrap items-center gap-3"
              style={{ animationDelay: '220ms' }}
            >
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--action)] px-5 text-sm font-medium text-[var(--action-contrast)] transition-[transform,background-color] duration-150 hover:bg-[var(--action-hover)] active:scale-[0.98]"
              >
                <span>{TEKS_UI.publik.ctaUtama}</span>
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>

          <div
            className="notula-hero-embun notula-kartu-fade-langsung lg:col-span-6"
            style={{ animationDelay: '180ms' }}
          >
            <img
              src={chatHeroSvg}
              alt="Pratinjau percakapan tim yang diubah menjadi tindak lanjut di Notula"
              className="notula-kartu-publik w-full rounded-2xl"
            />
          </div>
        </section>

        {/* 2. Dua Sumber Masukan, Satu Alur Kerja (Teks & Rekaman Suara) */}
        <section
          ref={sDuaSumber.ref}
          id="dua-sumber"
          className={`border-t border-[var(--border)] bg-[var(--surface-2)] py-14 sm:py-16 ${sDuaSumber.className}`}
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
              <img
                src={sumberTextSvg}
                alt="Catatan Teks: kenali pola chat otomatis, lewati pesan sistem, dan ubah tenggat lokal menjadi tanggal pasti"
                className="notula-kartu-fade notula-kartu-publik w-full rounded-xl border border-transparent"
                style={{ animationDelay: '0ms' }}
              />
              <img
                src={sumberAudioSvg}
                alt="Rekaman Suara: transkrip langsung di perangkatmu dan sunting salah dengar nama sebelum diekstrak"
                className="notula-kartu-fade notula-kartu-publik w-full rounded-xl border border-transparent"
                style={{ animationDelay: '120ms' }}
              />
            </div>

            <img
              src={tipsTextSvg}
              alt="Tips untuk obrolan grup yang panjang: sisipkan memulai percakapan di awal topik dan akhiri percakapan di akhir"
              className="notula-kartu-fade mt-8 w-full"
              style={{ animationDelay: '220ms' }}
            />
          </div>
        </section>

        {/* 3. Demo Alur 4 Langkah */}
        <section
          ref={sAlurKerja.ref}
          id="alur-kerja"
          className={`border-t border-[var(--border)] bg-[var(--bg)] py-16 sm:py-20 ${sAlurKerja.className}`}
        >
          <div className="notula-kartu-fade mx-auto max-w-6xl px-4 sm:px-6">
            <DemoAlurNotula />
          </div>
        </section>

        {/* 4. Sorotan Fitur Utama */}
        <section
          ref={sSorotan.ref}
          id="sorotan-fitur"
          className={`border-t border-[var(--border)] bg-[var(--surface-2)] py-16 sm:py-20 ${sSorotan.className}`}
        >
          <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text)] sm:text-3xl">
                {TEKS_UI.publik.sorotanJudul}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                {TEKS_UI.publik.sorotanSubjudul}
              </p>
            </div>

            <div className="notula-kartu-fade" style={{ animationDelay: '110ms' }}>
              <SorotanFiturNotula />
            </div>
          </div>
        </section>

        {/* 5. Tiga Cara Bereskan Hasil Rapat */}
        <section
          ref={sBanding.ref}
          className={`border-t border-[var(--border)] bg-[var(--bg)] py-16 sm:py-20 ${sBanding.className}`}
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text)] sm:text-3xl">
                {TEKS_UI.publik.tabelBandingJudul}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                {TEKS_UI.publik.tabelBandingSubjudul}
              </p>
            </div>

            <div
              className="notula-kartu-fade mt-8 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]"
              style={{ animationDelay: '100ms' }}
            >
              <table className="w-full min-w-[740px] border-collapse text-left text-sm leading-relaxed">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--text)]">
                    <th className="w-[15%] px-4 py-3.5">{TEKS_UI.publik.tabelBandingKolom[0]}</th>
                    <th className="w-[27%] px-4 py-3.5 text-[var(--text-muted)]">
                      {TEKS_UI.publik.tabelBandingKolom[1]}
                    </th>
                    <th className="w-[27%] px-4 py-3.5 text-[var(--text-muted)]">
                      {TEKS_UI.publik.tabelBandingKolom[2]}
                    </th>
                    <th className="w-[31%] border-l border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 font-display text-base">
                      Notula<span className="text-[var(--brand-dot)]">.</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {TEKS_UI.publik.tabelBandingBaris.map((baris, indeks) => (
                    <tr
                      key={baris.aspek}
                      className="notula-kartu-fade align-top"
                      style={{ animationDelay: `${Math.min(indeks, 3) * 110}ms` }}
                    >
                      <th scope="row" className="px-4 py-4 font-medium text-[var(--text)]">
                        {baris.aspek}
                      </th>
                      <td className="px-4 py-4 text-[var(--text-muted)]">{baris.manual}</td>
                      <td className="px-4 py-4 text-[var(--text-muted)]">{baris.bot}</td>
                      <td className="border-l border-[var(--border)] bg-[var(--surface-2)]/50 px-4 py-4 font-medium text-[var(--text)]">
                        {baris.notula}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 6. Pertanyaan yang Sering Ditanyakan (FAQ) */}
        <section
          ref={sFaq.ref}
          id="faq"
          className={`border-t border-[var(--border)] bg-[var(--surface-2)] py-16 sm:py-20 ${sFaq.className}`}
        >
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text)] sm:text-3xl">
                {TEKS_UI.publik.faqJudul}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                {TEKS_UI.publik.faqSubjudul}
              </p>
            </div>

            <div className="mt-8 space-y-3">
              {TEKS_UI.publik.faqDaftar.map((item, indeks) => (
                <details
                  key={item.tanya}
                  open={indeks === 0}
                  className="notula-kartu-fade group rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 transition-[border-color] duration-150 open:border-[var(--border-strong)]"
                  style={{ animationDelay: `${Math.min(indeks, 4) * 80}ms` }}
                >
                  <summary className="cursor-pointer list-none text-sm font-medium text-[var(--text)] sm:text-base">
                    <div className="flex items-center justify-between gap-4">
                      <span>{item.tanya}</span>
                      <span
                        aria-hidden="true"
                        className="shrink-0 font-mono-notula text-xs text-[var(--text-muted)] transition-transform duration-150 group-open:rotate-45"
                      >
                        +
                      </span>
                    </div>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
                    {item.jawab}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Penutup: Tombol CTA + Watermark Raksasa Notula. */}
        <section
          ref={sPenutup.ref}
          className={`overflow-hidden bg-[var(--bg)] pt-6 sm:pt-10 ${sPenutup.className}`}
        >
          <div className="notula-kartu-fade mx-auto flex max-w-6xl flex-col items-center px-4 text-center sm:px-6">
            <Link
              to="/register"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[var(--action)] px-6 text-sm font-medium text-[var(--action-contrast)] transition-[transform,background-color] duration-150 hover:bg-[var(--action-hover)] active:scale-[0.98]"
            >
              <span>{TEKS_UI.publik.ctaUtama}</span>
              <ArrowRight size={16} />
            </Link>
          </div>
          <div
            aria-hidden="true"
            className="notula-kartu-fade penutup-watermark mt-10 w-full px-2 text-center text-[clamp(5.2rem,22vw,16rem)]"
            style={{ animationDelay: '120ms' }}
          >
            Notula<span className="text-[var(--brand-dot)]">.</span>
          </div>
        </section>
      </main>

      <footer
        ref={sFooter.ref}
        className={`border-t border-[var(--border)] bg-[var(--bg)] py-8 ${sFooter.className}`}
      >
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
