import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MerekNotula } from '../../components/MerekNotula.js';
import { TombolTema } from '../../components/TombolTema.js';
import { TEKS_UI } from '../../strings/id.js';
import '../../styles/privasi-mugshot.css';

interface PoinPrivasi {
  label: string;
  kode: string;
  pilLabel: string;
  judul: string;
  isi: string;
}

const DAFTAR_PRIVASI: PoinPrivasi[] = [
  {
    label: 'POIN 01 · PRINSIP DATA',
    kode: 'ARSIP #01 / 03',
    pilLabel: '01 · Ruang Pribadi',
    judul: 'Ruang Pribadi & Izin Rekam',
    isi: 'Secara bawaan pemrosesan berlangsung di ruang kerjamu sendiri. Jika kamu mengaktifkan mode pemeriksaan lanjutan berbasis cloud, potongan catatan yang sudah disamarkan (seperti nomor kontak atau alamat email) akan dikirim ke layanan pilihanmu hanya untuk menyusun draf catatan. Pastikan peserta rapat sudah setuju sebelum obrolan atau suaranya direkam.',
  },
  {
    label: 'POIN 02 · RETENSI OTOMATIS',
    kode: 'ARSIP #02 / 03',
    pilLabel: '02 · Hapus Otomatis',
    judul: 'Hapus Naskah Otomatis',
    isi: 'Naskah mentah dapat diatur terhapus otomatis setelah diproses atau dalam 7 sampai 30 hari. Daftar tugas dan kutipan singkat tetap terjaga, dan salinan cadangan server dibersihkan berkala maksimal 14 hari.',
  },
  {
    label: 'POIN 03 · AKSES & BERBAGI',
    kode: 'ARSIP #03 / 03',
    pilLabel: '03 · Kunci & Tamu',
    judul: 'Kunci Akun & Tautan Tamu',
    isi: 'Kata sandi dan sesi akunmu terkunci rapat. Saat tautan proyek dibagikan ke anggota tim, naskah obrolan penuh otomatis disembunyikan secara bawaan.',
  },
];

const DURASI_BACA_MS = 5200;

export function HalamanPrivasi() {
  const [indeksAktif, setIndeksAktif] = useState(0);
  const [takutDiKertas, setTakutDiKertas] = useState(false);
  const [lirikan, setLirikan] = useState({ dx: 0, dy: 0 });
  const [tumpukan, setTumpukan] = useState<{ satu: string; dua: string }>({
    satu: '',
    dua: '',
  });
  const [statusPapan, setStatusPapan] = useState<'normal' | 'dibuang' | 'masuk-kanan'>('normal');
  const [statusPutih, setStatusPutih] = useState<'sembunyi' | 'masuk-bawa-papan' | 'sapu-tumpukan'>(
    'sembunyi',
  );
  const [kaget, setKaget] = useState(false);

  const kilatanRef = useRef<HTMLDivElement | null>(null);
  const stikerCekrekRef = useRef<HTMLDivElement | null>(null);
  const progresRef = useRef<HTMLDivElement | null>(null);

  const indeksRef = useRef(0);
  const transisiRef = useRef(false);
  const takutRef = useRef(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      return;
    }

    const timerIds: number[] = [];
    const tambahTimer = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timerIds.push(id);
    };

    const picuKilatanFoto = () => {
      const kilat = kilatanRef.current;
      const stiker = stikerCekrekRef.current;
      if (kilat && stiker) {
        kilat.classList.remove('jepret');
        stiker.classList.remove('muncul');
        kilat.getBoundingClientRect();
        kilat.classList.add('jepret');
        stiker.classList.add('muncul');
      }
      setKaget(true);
      tambahTimer(() => setKaget(false), 340);
    };

    tambahTimer(picuKilatanFoto, 350);

    let waktuBerjalanMs = 0;
    let frameTerakhir = performance.now();
    let rafId = 0;

    const gantiPapanKe = (indeksBaru: number) => {
      if (transisiRef.current || indeksBaru === indeksRef.current) return;
      transisiRef.current = true;
      const indeksLama = indeksRef.current;
      indeksRef.current = indeksBaru;
      waktuBerjalanMs = 0;
      if (progresRef.current) {
        progresRef.current.style.width = '0%';
      }

      // 1. Si Hitam melirik ke kanan melihat Si Putih berlari masuk
      setLirikan({ dx: 2.4, dy: 0.5 });
      setStatusPutih('masuk-bawa-papan');

      // 2. Si Putih menarik/menjatuhkan papan lama ke tumpukan bawah
      tambahTimer(() => {
        setLirikan({ dx: -2.4, dy: 1.5 });
        setStatusPapan('dibuang');

        if (indeksBaru === 1 && indeksLama === 0) {
          setTumpukan({ satu: 'tertumpuk-1', dua: '' });
        } else if (indeksBaru === 2) {
          setTumpukan({ satu: 'tertumpuk-1', dua: 'tertumpuk-2' });
        } else if (indeksBaru === 0) {
          setTumpukan({ satu: 'tertumpuk-1 dibersihkan', dua: 'tertumpuk-2 dibersihkan' });
          tambahTimer(() => setTumpukan({ satu: '', dua: '' }), 420);
        }
      }, 240);

      // 3. Siapkan papan baru di sisi kanan & selipkan ke cakar Si Hitam
      tambahTimer(() => {
        setIndeksAktif(indeksBaru);
        setStatusPapan('masuk-kanan');

        const tampilkanPapan = () => {
          setLirikan({ dx: 0, dy: 0 });
          setStatusPapan('normal');
        };
        requestAnimationFrame(() => requestAnimationFrame(tampilkanPapan));

        setStatusPutih(indeksBaru === 0 ? 'sapu-tumpukan' : 'sembunyi');
      }, 620);

      // 4. Kilatan kamera CEKREK! saat papan baru terpasang rapi
      tambahTimer(() => {
        picuKilatanFoto();
        setStatusPutih('sembunyi');
        transisiRef.current = false;
      }, 1050);
    };

    const loop = (sekarang: number) => {
      const delta = Math.min(sekarang - frameTerakhir, 64);
      frameTerakhir = sekarang;

      const dijeda = takutRef.current || transisiRef.current;
      if (!dijeda) {
        waktuBerjalanMs += delta;
        const persen = Math.min(100, (waktuBerjalanMs / DURASI_BACA_MS) * 100);
        if (progresRef.current) {
          progresRef.current.style.width = `${persen}%`;
        }
        if (waktuBerjalanMs >= DURASI_BACA_MS) {
          gantiPapanKe((indeksRef.current + 1) % DAFTAR_PRIVASI.length);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      timerIds.forEach((id) => clearTimeout(id));
    };
  }, []);

  const dataAktif = DAFTAR_PRIVASI[indeksAktif] ?? DAFTAR_PRIVASI[0]!;

  const handleMasukKertas = () => {
    takutRef.current = true;
    setTakutDiKertas(true);
  };

  const handleKeluarKertas = () => {
    takutRef.current = false;
    setTakutDiKertas(false);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="notula-header-masuk border-b border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="font-display text-2xl font-semibold tracking-tight text-[var(--text)]"
          >
            <MerekNotula />
          </Link>
          <TombolTema />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
            {TEKS_UI.privasi.judul}
          </h1>
          <p className="mt-2 text-base text-[var(--text-muted)]">{TEKS_UI.privasi.subjudul}</p>
        </div>

        {/* PANGGUNG MUGSHOT BEBAS TANPA BOX CARD & TANPA BADGE JEDA */}
        <section className="privasi-panggung-bebas mt-8" aria-label="Ilustrasi prinsip privasi Notula">
          <div className="privasi-area-foto">
            <div ref={kilatanRef} className="privasi-kilatan-kamera" />
            <div ref={stikerCekrekRef} className="privasi-stiker-cekrek">
              CEKREK!
            </div>

            {/* Latar Dinding Garis Pengukur Tinggi Badan */}
            <svg
              className="privasi-svg-pengukur"
              viewBox="0 0 920 410"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <line x1="460" y1="0" x2="460" y2="18" className="privasi-svg-garis-tema" strokeWidth="3" />
              <path
                d="M428 34 L444 16 L476 16 L492 34 Z"
                className="privasi-svg-isi-tema privasi-svg-garis-tema"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <ellipse
                cx="460"
                cy="34"
                rx="28"
                ry="5"
                className="privasi-svg-sorot privasi-svg-garis-tema"
                strokeWidth="1.8"
              />
              <polygon
                points="432,34 488,34 650,330 270,330"
                className="privasi-svg-sorot"
                opacity="0.22"
              />

              <g className="font-mono-notula privasi-svg-teks-redup" fontSize="11.5" fontWeight="700">
                <line x1="90" y1="68" x2="830" y2="68" className="privasi-svg-garis-halus" strokeWidth="1.8" />
                <line x1="120" y1="68" x2="145" y2="68" className="privasi-svg-garis-tema" strokeWidth="2.2" />
                <text x="52" y="72">35 cm</text>
                <text x="840" y="72">35 cm</text>

                <line x1="90" y1="114" x2="830" y2="114" className="privasi-svg-garis-halus" strokeWidth="1.8" strokeDasharray="6 6" />
                <line x1="120" y1="114" x2="138" y2="114" className="privasi-svg-garis-tema" strokeWidth="2" />
                <text x="52" y="118">30 cm</text>
                <text x="840" y="118">30 cm</text>

                <line x1="90" y1="160" x2="830" y2="160" className="privasi-svg-garis-halus" strokeWidth="1.8" />
                <line x1="120" y1="160" x2="145" y2="160" className="privasi-svg-garis-tema" strokeWidth="2.2" />
                <text x="52" y="164">25 cm</text>
                <text x="840" y="164">25 cm</text>

                <line x1="90" y1="206" x2="830" y2="206" className="privasi-svg-garis-halus" strokeWidth="1.8" strokeDasharray="6 6" />
                <line x1="120" y1="206" x2="138" y2="206" className="privasi-svg-garis-tema" strokeWidth="2" />
                <text x="52" y="210">20 cm</text>
                <text x="840" y="210">20 cm</text>

                <line x1="90" y1="252" x2="830" y2="252" className="privasi-svg-garis-halus" strokeWidth="1.8" />
                <line x1="120" y1="252" x2="145" y2="252" className="privasi-svg-garis-tema" strokeWidth="2.2" />
                <text x="52" y="256">15 cm</text>
                <text x="840" y="256">15 cm</text>

                <line x1="90" y1="298" x2="830" y2="298" className="privasi-svg-garis-halus" strokeWidth="1.8" strokeDasharray="6 6" />
                <line x1="120" y1="298" x2="138" y2="298" className="privasi-svg-garis-tema" strokeWidth="2" />
                <text x="52" y="302">10 cm</text>
                <text x="840" y="302">10 cm</text>
              </g>

              <line x1="0" y1="313" x2="920" y2="313" className="privasi-svg-garis-tema" strokeWidth="2.2" />
              <ellipse cx="460" cy="368" rx="135" ry="12" className="privasi-svg-bayangan-lantai" />
            </svg>

            {/* Tumpukan Papan Bekas */}
            <div className="privasi-tumpukan-bekas" aria-hidden="true">
              <div className={`privasi-papan-bekas ${tumpukan.satu}`}>ARSIP #01 · SELESAI</div>
              <div className={`privasi-papan-bekas ${tumpukan.dua}`}>ARSIP #02 · SELESAI</div>
            </div>

            {/* KARAKTER 1: SI HITAM MEMEGANG PAPAN PRIVASI */}
            <div
              className={`privasi-wadah-si-hitam ${kaget ? 'kaget' : ''} ${takutDiKertas ? 'takut' : ''}`}
            >
              <div className="privasi-kepala-wrap">
                {/* Balon kata alibi saat kursor menyentuh kertas */}
                <div className="privasi-balon-alibi" aria-hidden="true">
                  Bukan aku yang melakukannya...!
                </div>

                <svg
                  className="privasi-svg-si-hitam"
                  viewBox="0 0 180 124"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path
                    d="M132 108 Q164 102 162 74 Q160 58 148 63"
                    className="privasi-svg-garis-tinta"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                  />
                  <path d="M46 122 Q50 86 90 86 Q130 86 134 122 Z" className="privasi-svg-tinta" />
                  <path
                    d="M52 54 L54 14 L80 39 Z"
                    className="privasi-svg-tinta privasi-svg-garis-tinta"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M128 54 L126 14 L100 39 Z"
                    className="privasi-svg-tinta privasi-svg-garis-tinta"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <ellipse cx="90" cy="62" rx="44" ry="31" className="privasi-svg-tinta" />

                  {takutDiKertas ? (
                    <>
                      {/* Alis cemas/takut */}
                      <path
                        d="M61 48 Q69 41 78 44"
                        className="privasi-svg-garis-putih"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M119 48 Q111 41 102 44"
                        className="privasi-svg-garis-putih"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                      {/* Mata melotot takut dengan pupil kecil */}
                      <circle cx="71" cy="58" r="9.4" className="privasi-svg-putih" />
                      <circle cx="71" cy="58" r="2.2" className="privasi-svg-tinta" />
                      <circle cx="109" cy="58" r="9.4" className="privasi-svg-putih" />
                      <circle cx="109" cy="58" r="2.2" className="privasi-svg-tinta" />
                      {/* Tetes keringat dingin */}
                      <path
                        d="M124 44 Q129 51 124 55 Q119 51 124 44 Z"
                        className="privasi-svg-info"
                        strokeWidth="1.5"
                      />
                      {/* Mulut gugup bergelombang */}
                      <path
                        d="M80 76 Q85 72 90 76 Q95 80 100 76"
                        className="privasi-svg-garis-putih"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </>
                  ) : (
                    <>
                      {/* Alis pasrah normal */}
                      <path
                        d="M62 46 Q70 42 78 46"
                        className="privasi-svg-garis-putih"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M102 46 Q110 42 118 46"
                        className="privasi-svg-garis-putih"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                      {/* Mata putih besar berpupil melirik */}
                      <circle cx="71" cy="58" r="8.2" className="privasi-svg-putih" />
                      <circle
                        cx="71"
                        cy="58"
                        r="3.8"
                        className="privasi-svg-tinta"
                        transform={`translate(${lirikan.dx}, ${lirikan.dy})`}
                      />
                      <circle cx="109" cy="58" r="8.2" className="privasi-svg-putih" />
                      <circle
                        cx="109"
                        cy="58"
                        r="3.8"
                        className="privasi-svg-tinta"
                        transform={`translate(${lirikan.dx}, ${lirikan.dy})`}
                      />
                      {/* Mulut pasrah lucu */}
                      <path
                        d="M81 76 Q90 72.5 99 76"
                        className="privasi-svg-garis-putih"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </>
                  )}

                  <path d="M87 67 L93 67 L90 70.5 Z" className="privasi-svg-putih" />
                  <path
                    d="M32 58 L50 60 M30 67 L49 67 M130 60 L148 58 M131 67 L150 67"
                    className="privasi-svg-garis-tema"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              {/* Papan Pengumuman Mugshot (Hover di sini memicu ekspresi takut + jeda) */}
              <article
                className={`privasi-papan-utama ${statusPapan === 'normal' ? '' : statusPapan}`}
                aria-live="polite"
                onMouseEnter={handleMasukKertas}
                onMouseLeave={handleKeluarKertas}
              >
                <span className="privasi-cakar-kiri" aria-hidden="true" />
                <span className="privasi-cakar-kanan" aria-hidden="true" />

                <div className="privasi-header-papan">
                  <span className="privasi-label-poin">{dataAktif.label}</span>
                  <span className="privasi-kode-kasus">{dataAktif.kode}</span>
                </div>

                <h2 className="privasi-judul-papan">{dataAktif.judul}</h2>
                <p className="privasi-isi-papan">{dataAktif.isi}</p>
              </article>

              <div className="privasi-kaki-si-hitam" aria-hidden="true">
                <span className="privasi-sepatu-cakar" />
                <span className="privasi-sepatu-cakar" />
              </div>
            </div>

            {/* KARAKTER 2: SI PUTIH ASISTEN PENUKAR PAPAN */}
            <div
              className={`privasi-aktor-si-putih ${statusPutih === 'sembunyi' ? '' : statusPutih}`}
              aria-hidden="true"
            >
              <svg viewBox="0 0 146 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                <g className="privasi-svg-garis-tema" strokeWidth="2.2" strokeLinecap="round">
                  <line x1="122" y1="44" x2="140" y2="44" />
                  <line x1="126" y1="56" x2="143" y2="56" />
                </g>
                <path
                  d="M106 82 Q128 76 127 56 Q126 46 116 49 Q110 51 112 60 Q113 68 98 73 Z"
                  className="privasi-svg-putih privasi-svg-garis-tinta"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <ellipse
                  cx="76"
                  cy="84"
                  rx="28"
                  ry="20"
                  className="privasi-svg-putih privasi-svg-garis-tinta"
                  strokeWidth="2.5"
                />
                <rect
                  x="54"
                  y="96"
                  width="15"
                  height="12"
                  rx="6"
                  className="privasi-svg-putih privasi-svg-garis-tinta"
                  strokeWidth="2.3"
                />
                <rect
                  x="83"
                  y="96"
                  width="15"
                  height="12"
                  rx="6"
                  className="privasi-svg-putih privasi-svg-garis-tinta"
                  strokeWidth="2.3"
                />
                <path
                  d="M50 42 L48 18 L68 33 Z"
                  className="privasi-svg-putih privasi-svg-garis-tinta"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <path
                  d="M84 33 L104 18 L102 42 Z"
                  className="privasi-svg-tinta privasi-svg-garis-tinta"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <ellipse
                  cx="76"
                  cy="54"
                  rx="31"
                  ry="22"
                  className="privasi-svg-putih privasi-svg-garis-tinta"
                  strokeWidth="2.5"
                />
                <ellipse cx="55" cy="59" rx="5" ry="3" className="privasi-svg-pipi" />
                <ellipse cx="97" cy="59" rx="5" ry="3" className="privasi-svg-pipi" />
                <circle cx="63" cy="51" r="4.5" className="privasi-svg-tinta" />
                <circle cx="61.7" cy="49.7" r="1.5" className="privasi-svg-putih" />
                <circle cx="89" cy="51" r="4.5" className="privasi-svg-tinta" />
                <circle cx="87.7" cy="49.7" r="1.5" className="privasi-svg-putih" />
                <path d="M73.5 57.5 L78.5 57.5 L76 60.8 Z" className="privasi-svg-tinta" />
                <path
                  d="M70 62.5 Q73 66.5 76 62.5 Q79 66.5 82 62.5"
                  className="privasi-svg-garis-tinta"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M36 52 L48 54 M35 59 L48 59 M104 54 L116 52 M104 59 L117 59"
                  className="privasi-svg-garis-tinta"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <rect
                  x="8"
                  y="64"
                  width="44"
                  height="32"
                  rx="7"
                  className="privasi-svg-sorot privasi-svg-garis-tinta"
                  strokeWidth="2.3"
                  transform="rotate(-8 8 64)"
                />
                <line
                  x1="15"
                  y1="74"
                  x2="42"
                  y2="70"
                  className="privasi-svg-garis-tinta"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <line
                  x1="17"
                  y1="82"
                  x2="36"
                  y2="79"
                  className="privasi-svg-garis-tinta"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <circle
                  cx="48"
                  cy="79"
                  r="6.5"
                  className="privasi-svg-putih privasi-svg-garis-tinta"
                  strokeWidth="2.2"
                />
              </svg>
            </div>
          </div>

          {/* Footer Pasif Tanpa Tombol */}
          <div className="privasi-footer-kartu">
            <div className="privasi-trek-progres" aria-hidden="true">
              <div ref={progresRef} className="privasi-isi-progres" />
            </div>

            <div className="privasi-indikator-pasif" aria-label="Urutan poin privasi">
              {DAFTAR_PRIVASI.map((poin, idx) => (
                <span
                  key={poin.kode}
                  className={`privasi-lencana-pasif ${idx === indeksAktif ? 'aktif' : ''}`}
                >
                  {poin.pilLabel}
                </span>
              ))}
            </div>

            <span className="privasi-petunjuk-hover">Arahkan kursor ke kertas untuk menjeda</span>
          </div>
        </section>
      </main>
    </div>
  );
}
