import { useEffect, useRef, type CSSProperties } from 'react';
import '../styles/sorotan-fitur.css';

const TOTAL_DURASI_MS = 16500;

interface TitikTujuan {
  x: number;
  y: number;
}

interface PoseKucing {
  x: number;
  y: number;
  sx: number;
  sy: number;
  rot: number;
  diUdara: boolean;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function hitungPoseKucing(
  tLocal: number,
  mulaiMs: number,
  selesaiMs: number,
  p0: TitikTujuan,
  p1: TitikTujuan,
  offsetX: number,
  tinggiBusur: number,
  skalaDasar: number,
): PoseKucing {
  const raw = (tLocal - mulaiMs) / (selesaiMs - mulaiMs);
  const u = clamp01(raw);

  if (u <= 0) {
    return { x: p0.x + offsetX, y: p0.y, sx: skalaDasar, sy: skalaDasar, rot: 0, diUdara: false };
  }
  if (u >= 1) {
    return { x: p1.x + offsetX, y: p1.y, sx: skalaDasar, sy: skalaDasar, rot: 0, diUdara: false };
  }

  const eu = easeInOut(u);
  const x = p0.x + (p1.x - p0.x) * eu + offsetX;
  const busur = 4 * u * (1 - u) * tinggiBusur;
  const y = p0.y + (p1.y - p0.y) * eu - busur;

  let sx = skalaDasar;
  let sy = skalaDasar;
  if (u < 0.14) {
    sx = skalaDasar * 1.15;
    sy = skalaDasar * 0.85;
  } else if (u > 0.86) {
    sx = skalaDasar * 1.18;
    sy = skalaDasar * 0.82;
  } else {
    sx = skalaDasar * 0.92;
    sy = skalaDasar * 1.1;
  }

  const arah = p1.x >= p0.x ? 1 : -1;
  const rot = Math.cos(u * Math.PI) * -14 * arah;

  return { x, y, sx, sy, rot, diUdara: true };
}

export function SorotanFiturNotula() {
  const lapisKucingRef = useRef<HTMLDivElement | null>(null);
  const kartuRefs = useRef<(HTMLDivElement | null)[]>([]);

  const btnGabungkanRef = useRef<HTMLSpanElement | null>(null);
  const lencanaLintasRef = useRef<HTMLSpanElement | null>(null);
  const agendaSeminarRef = useRef<HTMLDivElement | null>(null);
  const lencanaPjTanyaRef = useRef<HTMLSpanElement | null>(null);
  const sorotKutipanRef = useRef<HTMLSpanElement | null>(null);
  const pilHapusLangsungRef = useRef<HTMLDivElement | null>(null);
  const bannerAmanRef = useRef<HTMLDivElement | null>(null);
  const tulangIkanRef = useRef<HTMLDivElement | null>(null);

  const kucingPutihRef = useRef<HTMLDivElement | null>(null);
  const kucingHitamRef = useRef<HTMLDivElement | null>(null);
  const jejakPutihRef = useRef<SVGGElement | null>(null);
  const jejakHitamRef = useRef<SVGGElement | null>(null);
  const mataPutihNormalRef = useRef<SVGGElement | null>(null);
  const mataPutihSenangRef = useRef<SVGGElement | null>(null);
  const mataHitamNormalRef = useRef<SVGGElement | null>(null);
  const mataHitamSenangRef = useRef<SVGGElement | null>(null);
  const pestaRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      return;
    }

    let waktuMs = 0;
    let frameTerakhir = performance.now();
    let kartuMendaratTerakhir = -1;
    let pestaTerpicu = false;
    let rafId = 0;

    const hitungTitikTujuan = (): TitikTujuan[] | null => {
      const lapis = lapisKucingRef.current;
      if (!lapis) return null;
      const lr = lapis.getBoundingClientRect();
      if (lr.width === 0 || lr.height === 0) return null;

      const titikKartu: TitikTujuan[] = [];
      for (let i = 0; i < 4; i += 1) {
        const el = kartuRefs.current[i];
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const rasioX = i === 3 ? 0.52 : 0.48;
        titikKartu.push({
          x: r.left - lr.left + r.width * rasioX,
          y: r.top - lr.top + 3,
        });
      }

      const start: TitikTujuan = {
        x: Math.min(lr.width * 0.78, titikKartu[0]!.x),
        y: Math.max(24, titikKartu[0]!.y - 52),
      };

      return [start, ...titikKartu];
    };

    const terapkanPose = (
      el: HTMLDivElement | null,
      jejakEl: SVGGElement | null,
      pose: PoseKucing,
      menghadapKiri: boolean,
    ) => {
      if (!el) return;
      const balik = menghadapKiri ? -1 : 1;
      el.style.transform = `translate(${pose.x}px, ${pose.y}px) scale(${pose.sx * balik}, ${pose.sy}) rotate(${pose.rot * balik}deg)`;
      jejakEl?.setAttribute('opacity', pose.diUdara ? '1' : '0');
    };

    const setMataSenang = (aktif: boolean) => {
      mataPutihNormalRef.current?.setAttribute('opacity', aktif ? '0' : '1');
      mataPutihSenangRef.current?.setAttribute('opacity', aktif ? '1' : '0');
      mataHitamNormalRef.current?.setAttribute('opacity', aktif ? '0' : '1');
      mataHitamSenangRef.current?.setAttribute('opacity', aktif ? '1' : '0');
    };

    const picuPestaTulang = (x: number, y: number) => {
      pestaRefs.current.forEach((el, idx) => {
        if (!el) return;
        el.style.setProperty('--tx', `${x + (idx - 1) * 18}px`);
        el.style.setProperty('--ty', `${y - 26}px`);
        el.classList.remove('aktif');
        el.getBoundingClientRect();
        el.classList.add('aktif');
      });
    };

    const renderFrame = (t: number) => {
      const titik = hitungTitikTujuan();
      if (!titik) return;

      let seg = 0;
      if (t >= 9900) seg = 3;
      else if (t >= 6600) seg = 2;
      else if (t >= 3300) seg = 1;

      const batasSeg = [0, 3300, 6600, 9900];
      const tSeg = t - batasSeg[seg]!;
      const p0 = titik[seg]!;
      const p1 = titik[seg + 1]!;
      const tinggiBusur = seg === 0 ? 78 : 118;

      const posePutih = hitungPoseKucing(tSeg, 200, 1120, p0, p1, -30, tinggiBusur, 1);
      const poseHitam = hitungPoseKucing(tSeg, 360, 1280, p0, p1, 30, tinggiBusur + 12, 0.96);

      const keKiri = p1.x < p0.x - 20;
      terapkanPose(kucingPutihRef.current, jejakPutihRef.current, posePutih, keKiri);
      terapkanPose(kucingHitamRef.current, jejakHitamRef.current, poseHitam, keKiri);

      const sudahMendarat = tSeg >= 1120;
      kartuRefs.current.forEach((el, idx) => {
        el?.classList.toggle('aktif', idx === seg && sudahMendarat);
      });

      if (sudahMendarat && kartuMendaratTerakhir !== seg) {
        kartuMendaratTerakhir = seg;
        const k = kartuRefs.current[seg];
        if (k) {
          k.classList.remove('mendarat');
          k.getBoundingClientRect();
          k.classList.add('mendarat');
        }
      }

      // Kartu 1: Gabungkan -> Tergabung ✓
      const klikGabung = t >= 1450 && t <= 1680;
      const sudahTergabung = t >= 1650 && t < 3600;
      if (btnGabungkanRef.current) {
        btnGabungkanRef.current.classList.toggle('klik', klikGabung);
        btnGabungkanRef.current.classList.toggle('tergabung', sudahTergabung);
        btnGabungkanRef.current.textContent = sudahTergabung ? 'Tergabung ✓' : 'Gabungkan';
      }

      // Kartu 2: Kalender Universal menyala
      const faseKartu2 = t >= 4420 && t < 6900;
      agendaSeminarRef.current?.classList.toggle('fokus-agenda', faseKartu2);
      lencanaLintasRef.current?.classList.toggle('tampil', faseKartu2);

      // Kartu 3: Tanya Proyek menyorot kutipan & PJ: Rina
      const faseKartu3 = t >= 7720 && t < 10200;
      sorotKutipanRef.current?.classList.toggle('aktif', faseKartu3);
      lencanaPjTanyaRef.current?.classList.toggle('tampil', faseKartu3);

      // Kartu 4: Sampai di tulang ikan -> perayaan
      const faseKartu4 = t >= 11020;
      pilHapusLangsungRef.current?.classList.toggle('denyut', faseKartu4);
      bannerAmanRef.current?.classList.toggle('menyala', faseKartu4);
      tulangIkanRef.current?.classList.toggle('goyang', faseKartu4);
      setMataSenang(faseKartu4);

      if (faseKartu4 && !pestaTerpicu) {
        pestaTerpicu = true;
        picuPestaTulang(titik[4]!.x + 56, titik[4]!.y - 12);
      } else if (!faseKartu4) {
        pestaTerpicu = false;
      }
    };

    const loop = (sekarang: number) => {
      const delta = Math.min(sekarang - frameTerakhir, 64);
      frameTerakhir = sekarang;

      waktuMs += delta;
      if (waktuMs >= TOTAL_DURASI_MS) {
        waktuMs %= TOTAL_DURASI_MS;
        kartuMendaratTerakhir = -1;
        pestaTerpicu = false;
      }

      renderFrame(waktuMs);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="sorotan-panggung">
      <div className="sorotan-daftar-fitur">
        {/* BARIS 1: Teks Kiri, Kartu Pratinjau Kanan */}
        <div
          className="sorotan-baris-fitur"
          aria-label="Semua jadi draf dulu, tugas ganda tinggal digabung"
        >
          <div className="sorotan-kolom-teks">
            <h3>Semua jadi draf dulu, tugas ganda tinggal digabung</h3>
            <p>
              Hasil ekstraksi tidak langsung masuk ke papan sebelum kamu setujui. Kalau tugas yang
              sama muncul lagi di obrolan lain, kamu tinggal membandingkan keduanya lalu
              menggabungkannya dalam sekali klik.
            </p>
          </div>

          <div
            ref={(el) => {
              kartuRefs.current[0] = el;
            }}
            className="sorotan-kartu-pratinjau"
          >
            <div className="sorotan-grid-banding">
              <div className="sorotan-kotak-item">
                <div className="sorotan-label-kotak">Tugas di Papan</div>
                <div className="sorotan-judul-kotak">Kumpulkan revisi tabel lampiran</div>
                <div className="sorotan-meta-kotak">PJ: Bowo · Besok, 10.00</div>
              </div>

              <div className="sorotan-kotak-item kanan">
                <div className="sorotan-label-kotak">Temuan Baru di Chat</div>
                <div className="sorotan-blok-stabilo">
                  &ldquo;Revisi lampiran dikumpulkan besok pukul 10.00 WIB&rdquo;
                </div>
                <div className="sorotan-baris-tombol-gabung">
                  <span className="sorotan-btn-mini-sekunder">Pertahankan lama</span>
                  <span ref={btnGabungkanRef} className="sorotan-btn-mini-gabung">
                    Gabungkan
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BARIS 2: Kartu Pratinjau Kiri, Teks Kanan */}
        <div
          className="sorotan-baris-fitur terbalik"
          aria-label="Kalender Universal untuk semua proyek"
        >
          <div
            ref={(el) => {
              kartuRefs.current[1] = el;
            }}
            className="sorotan-kartu-pratinjau"
          >
            <div className="sorotan-header-kalender">
              <div className="sorotan-judul-kalender-kiri">
                <span>Kalender Universal</span>
                <span ref={lencanaLintasRef} className="sorotan-lencana-lintas">
                  Lintas 3 proyek
                </span>
              </div>
              <span className="sorotan-bulan-kalender">Desember 2026</span>
            </div>

            <div className="sorotan-grid-hari">
              <div className="sorotan-kolom-hari">
                <div className="sorotan-tanggal-hari">Sen, 21 Des</div>
                <div ref={agendaSeminarRef} className="sorotan-pil-agenda laut">
                  <span className="sorotan-titik-proyek" />
                  <span>Seminar KP · Cek aula</span>
                </div>
              </div>

              <div className="sorotan-kolom-hari">
                <div className="sorotan-tanggal-hari">Rab, 23 Des</div>
                <div className="sorotan-pil-agenda toska">
                  <span className="sorotan-titik-proyek" />
                  <span>Skripsi · Revisi Bab 4</span>
                </div>
              </div>

              <div className="sorotan-kolom-hari">
                <div className="sorotan-tanggal-hari">Jum, 25 Des</div>
                <div className="sorotan-pil-agenda batu">
                  <span className="sorotan-titik-proyek" />
                  <span>Sprint · Demo final</span>
                </div>
              </div>
            </div>
          </div>

          <div className="sorotan-kolom-teks">
            <h3>Kalender Universal untuk semua proyek</h3>
            <p>
              Pantau seluruh tenggat lintas proyek dalam satu kalender, jadi jadwal yang berdekatan
              atau bentrok langsung terlihat.
            </p>
          </div>
        </div>

        {/* BARIS 3: Teks Kiri, Kartu Pratinjau Kanan */}
        <div className="sorotan-baris-fitur" aria-label="Tanyakan tentang proyekmu">
          <div className="sorotan-kolom-teks">
            <h3>Tanyakan tentang proyekmu</h3>
            <p>
              Cari keputusan, tugas, atau siapa yang bertanggung jawab dari tumpukan catatan,
              lengkap dengan kutipan obrolan asalnya.
            </p>
          </div>

          <div
            ref={(el) => {
              kartuRefs.current[2] = el;
            }}
            className="sorotan-kartu-pratinjau"
          >
            <div className="sorotan-bilah-tanya">
              <span>Siapa yang bertugas memeriksa proyektor aula?</span>
              <span ref={lencanaPjTanyaRef} className="sorotan-lencana-pj-tanya">
                PJ: Rina
              </span>
            </div>

            <div className="sorotan-kotak-sitasi">
              <div className="sorotan-header-sitasi">
                <span className="sorotan-tag-sumber">#001 · Notulen Logistik</span>
                <span className="sorotan-tautan-sumber">Lihat sumber -&gt;</span>
              </div>
              <p className="sorotan-kutipan-sitasi">
                &ldquo;Budi:{' '}
                <span ref={sorotKutipanRef} className="sorotan-sorot-kutipan">
                  Tolong Rina cek proyektor aula
                </span>{' '}
                besok pagi sebelum acara.&rdquo;
              </p>
            </div>
          </div>
        </div>

        {/* BARIS 4: Kartu Pratinjau Kiri (+ Tulang Ikan), Teks Kanan */}
        <div className="sorotan-baris-fitur terbalik" aria-label="Data dikendalikan sendiri">
          <div
            ref={(el) => {
              kartuRefs.current[3] = el;
            }}
            className="sorotan-kartu-pratinjau"
          >
            {/* Tulang Ikan di atas piring kecil di tepi kanan atas Kartu 4 */}
            <div ref={tulangIkanRef} className="sorotan-piring-tulang-ikan" aria-hidden="true">
              <svg
                viewBox="0 0 100 46"
                width="96"
                height="44"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <ellipse
                  cx="50"
                  cy="36"
                  rx="42"
                  ry="7.5"
                  className="sorotan-svg-isi-terang sorotan-svg-garis-tema"
                  strokeWidth="2.2"
                />
                <ellipse
                  cx="50"
                  cy="35"
                  rx="28"
                  ry="3.5"
                  className="sorotan-svg-isi-dasar sorotan-svg-garis-tema"
                  strokeWidth="1.4"
                />
                <g transform="translate(50, 21) rotate(-6)">
                  <path
                    d="M-26 0 L-12 -9 Q-15 0 -12 9 Z"
                    className="sorotan-svg-isi-terang sorotan-svg-garis-tema"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <circle cx="-17" cy="-1.5" r="1.4" className="sorotan-svg-isi-tinta" />
                  <line
                    x1="-12"
                    y1="0"
                    x2="18"
                    y2="0"
                    className="sorotan-svg-garis-tema"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                  />
                  <line
                    x1="-5"
                    y1="-6.5"
                    x2="-5"
                    y2="6.5"
                    className="sorotan-svg-garis-tema"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <line
                    x1="2.5"
                    y1="-7.5"
                    x2="2.5"
                    y2="7.5"
                    className="sorotan-svg-garis-tema"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <line
                    x1="10"
                    y1="-6"
                    x2="10"
                    y2="6"
                    className="sorotan-svg-garis-tema"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M18 0 L27 -7.5 L23.5 0 L27 7.5 Z"
                    className="sorotan-svg-isi-terang sorotan-svg-garis-tema"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                </g>
              </svg>
            </div>

            <div className="sorotan-label-retensi">Kebijakan penyimpanan naskah mentah</div>
            <div className="sorotan-baris-opsi-retensi">
              <div ref={pilHapusLangsungRef} className="sorotan-pil-retensi terpilih">
                Hapus langsung
              </div>
              <div className="sorotan-pil-retensi">Simpan 7 hari</div>
              <div className="sorotan-pil-retensi">Simpan 30 hari</div>
              <div className="sorotan-pil-retensi">Pertahankan</div>
            </div>
            <div ref={bannerAmanRef} className="sorotan-banner-aman">
              <span>✓</span>
              <span>
                Naskah mentah bersih dari pencarian, item tugas dan kutipan singkat tetap aman.
              </span>
            </div>
          </div>

          <div className="sorotan-kolom-teks">
            <h3>Data dikendalikan sendiri</h3>
            <p>
              Atur kapan naskah obrolan mentah dihapus otomatis, baik langsung setelah diproses, 7
              hari, maupun 30 hari. Daftar tugas dan kutipan singkatnya tetap tersimpan.
            </p>
          </div>
        </div>
      </div>

      {/* OVERLAY KOREOGRAFI DUA KUCING MELOMPAT */}
      <div ref={lapisKucingRef} className="sorotan-lapis-kucing" aria-hidden="true">
        <div
          ref={(el) => {
            pestaRefs.current[0] = el;
          }}
          className="sorotan-partikel-pesta"
          style={{ '--dx': '-24px' } as CSSProperties}
        >
          <svg width="22" height="22" viewBox="0 0 24 24">
            <path
              d="M12 20.5C12 20.5 3.5 15 3.5 8.8C3.5 6 5.7 4 8.3 4C10 4 11.4 4.9 12 6.1C12.6 4.9 14 4 15.7 4C18.3 4 20.5 6 20.5 8.8C20.5 15 12 20.5 12 20.5Z"
              className="sorotan-svg-isi-merek sorotan-svg-garis-tema"
              strokeWidth="1.8"
            />
          </svg>
        </div>
        <div
          ref={(el) => {
            pestaRefs.current[1] = el;
          }}
          className="sorotan-partikel-pesta"
          style={{ '--dx': '22px' } as CSSProperties}
        >
          <svg width="20" height="20" viewBox="0 0 24 24">
            <path
              d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"
              className="sorotan-svg-isi-kilau sorotan-svg-garis-tema"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <div
          ref={(el) => {
            pestaRefs.current[2] = el;
          }}
          className="sorotan-partikel-pesta"
          style={{ '--dx': '0px' } as CSSProperties}
        >
          <svg width="20" height="20" viewBox="0 0 24 24">
            <path
              d="M12 20.5C12 20.5 3.5 15 3.5 8.8C3.5 6 5.7 4 8.3 4C10 4 11.4 4.9 12 6.1C12.6 4.9 14 4 15.7 4C18.3 4 20.5 6 20.5 8.8C20.5 15 12 20.5 12 20.5Z"
              className="sorotan-svg-isi-sorot sorotan-svg-garis-tema"
              strokeWidth="1.8"
            />
          </svg>
        </div>

        {/* KUCING 1: SI PUTIH */}
        <div ref={kucingPutihRef} className="sorotan-aktor-kucing">
          <svg viewBox="0 0 84 68" fill="none" xmlns="http://www.w3.org/2000/svg">
            <g
              ref={jejakPutihRef}
              opacity="0"
              className="sorotan-svg-garis-tema"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <line x1="6" y1="22" x2="17" y2="26" />
              <line x1="3" y1="34" x2="15" y2="35" />
            </g>
            <path
              d="M22 44 Q8 39 9 27 Q10 21 16 23 Q20 25 19 31 Q18 36 27 39 Z"
              className="sorotan-svg-isi-putih sorotan-svg-garis-tinta"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <ellipse
              cx="42"
              cy="46"
              rx="18"
              ry="12"
              className="sorotan-svg-isi-putih sorotan-svg-garis-tinta"
              strokeWidth="2.4"
            />
            <rect
              x="28"
              y="52"
              width="10"
              height="8"
              rx="4"
              className="sorotan-svg-isi-putih sorotan-svg-garis-tinta"
              strokeWidth="2.2"
            />
            <rect
              x="46"
              y="52"
              width="10"
              height="8"
              rx="4"
              className="sorotan-svg-isi-putih sorotan-svg-garis-tinta"
              strokeWidth="2.2"
            />
            <path
              d="M26 21 L25 7 L37 16 Z"
              className="sorotan-svg-isi-putih sorotan-svg-garis-tinta"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M47 16 L59 7 L58 21 Z"
              className="sorotan-svg-isi-tinta sorotan-svg-garis-tinta"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <ellipse
              cx="42"
              cy="28"
              rx="19"
              ry="13.5"
              className="sorotan-svg-isi-putih sorotan-svg-garis-tinta"
              strokeWidth="2.4"
            />
            <ellipse cx="29" cy="31" rx="3" ry="1.8" className="sorotan-svg-isi-pipi" />
            <ellipse cx="55" cy="31" rx="3" ry="1.8" className="sorotan-svg-isi-pipi" />
            <g ref={mataPutihNormalRef}>
              <circle cx="34" cy="26.5" r="3" className="sorotan-svg-isi-tinta" />
              <circle cx="34.9" cy="25.5" r="1" className="sorotan-svg-isi-putih" />
              <circle cx="50" cy="26.5" r="3" className="sorotan-svg-isi-tinta" />
              <circle cx="50.9" cy="25.5" r="1" className="sorotan-svg-isi-putih" />
            </g>
            <g
              ref={mataPutihSenangRef}
              opacity="0"
              className="sorotan-svg-garis-tinta"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M30.5 28 L34 24 L37.5 28" />
              <path d="M46.5 28 L50 24 L53.5 28" />
            </g>
            <path d="M40.5 30.5 L43.5 30.5 L42 32.5 Z" className="sorotan-svg-isi-tinta" />
            <path
              d="M38.5 33.5 Q40.2 36 42 33.5 Q43.8 36 45.5 33.5"
              className="sorotan-svg-garis-tinta"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M18 27 L25 28 M17 31 L25 31 M59 28 L66 27 M59 31 L67 31"
              className="sorotan-svg-garis-tinta"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* KUCING 2: SI HITAM */}
        <div ref={kucingHitamRef} className="sorotan-aktor-kucing">
          <svg viewBox="0 0 84 68" fill="none" xmlns="http://www.w3.org/2000/svg">
            <g
              ref={jejakHitamRef}
              opacity="0"
              className="sorotan-svg-garis-tema"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <line x1="6" y1="22" x2="17" y2="26" />
              <line x1="3" y1="34" x2="15" y2="35" />
            </g>
            <path
              d="M23 47 Q9 43 11 28 Q12 22 17 24"
              className="sorotan-svg-garis-tinta"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <ellipse cx="42" cy="46" rx="17" ry="12" className="sorotan-svg-isi-tinta" />
            <rect x="29" y="52" width="9.5" height="8" rx="4" className="sorotan-svg-isi-tinta" />
            <rect x="46" y="52" width="9.5" height="8" rx="4" className="sorotan-svg-isi-tinta" />
            <path
              d="M25 23 L27 6 L39 17 Z"
              className="sorotan-svg-isi-tinta sorotan-svg-garis-tinta"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M45 17 L57 6 L59 23 Z"
              className="sorotan-svg-isi-tinta sorotan-svg-garis-tinta"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <ellipse cx="42" cy="28" rx="19" ry="13.5" className="sorotan-svg-isi-tinta" />
            <path
              d="M29 20.5 L37 22.5"
              className="sorotan-svg-garis-putih"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M46 22 Q51 19 55 21"
              className="sorotan-svg-garis-putih"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <g ref={mataHitamNormalRef}>
              <circle cx="34" cy="26" r="3.6" className="sorotan-svg-isi-putih" />
              <circle cx="35.3" cy="26" r="1.7" className="sorotan-svg-isi-tinta" />
              <circle cx="50" cy="26" r="3.6" className="sorotan-svg-isi-putih" />
              <circle cx="51.3" cy="26" r="1.7" className="sorotan-svg-isi-tinta" />
            </g>
            <g
              ref={mataHitamSenangRef}
              opacity="0"
              className="sorotan-svg-garis-putih"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M30.5 27.5 L34 23.5 L37.5 27.5" />
              <path d="M46.5 27.5 L50 23.5 L53.5 27.5" />
            </g>
            <path
              d="M33 32 Q41 37.5 51 33.5"
              className="sorotan-svg-garis-putih"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path d="M37 34.4 L38.4 37 L40 34.9 Z" className="sorotan-svg-isi-putih" />
            <path
              d="M17 27 L25 28 M16 31 L24 31 M59 28 L67 27 M60 31 L68 31"
              className="sorotan-svg-garis-tema"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
