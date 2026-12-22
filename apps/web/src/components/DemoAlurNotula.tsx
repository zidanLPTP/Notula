import { useEffect, useRef, useState } from 'react';
import { Check, FileText } from '@phosphor-icons/react';
import '../styles/demo-alur.css';
import { TEKS_UI } from '../strings/id.js';

interface ContohItemEkstraksi {
  jenis: 'task' | 'decision' | 'question' | 'note';
  labelJenis: string;
  ref: string;
  judul: string;
  meta: string;
}

interface ContohPercakapanDemo {
  id: 'whatsapp' | 'transkrip' | 'dialog' | 'bebas';
  labelFormat: string;
  namaBerkas: string;
  baris: Array<{ nomor: string; teks: string; sorot?: boolean }>;
  hasil: ContohItemEkstraksi[];
}

const CONTOH_PERCAKAPAN: ContohPercakapanDemo[] = [
  {
    id: 'whatsapp',
    labelFormat: 'Chat Grup',
    namaBerkas: 'Grup-Panitia-Seminar.txt',
    baris: [
      {
        nomor: '#001',
        teks: '14/12 09.02 - Bowo: Tolong Rina cek jadwal ruang aula sebelum Kamis.',
        sorot: true,
      },
      {
        nomor: '#002',
        teks: '14/12 09.04 - Dina: Sepakat pembicara utama memakai tema AI terapan.',
        sorot: true,
      },
      { nomor: '#003', teks: '14/12 09.05 - Teddy: Konsumsi tamu undangan berapa porsi totalnya?' },
      {
        nomor: '#004',
        teks: '14/12 09.07 - Rina: Catatan: proyektor aula 2 baru diperbaiki teknisi.',
      },
    ],
    hasil: [
      {
        jenis: 'task',
        labelJenis: 'Tugas',
        ref: '#001',
        judul: 'Cek jadwal ruang aula',
        meta: 'PJ: Rina · Sebelum Kamis',
      },
      {
        jenis: 'decision',
        labelJenis: 'Keputusan',
        ref: '#002',
        judul: 'Tema pembicara utama memakai AI terapan',
        meta: 'Disepakati tim',
      },
      {
        jenis: 'question',
        labelJenis: 'Pertanyaan',
        ref: '#003',
        judul: 'Berapa porsi total konsumsi tamu undangan?',
        meta: 'Menunggu jawaban',
      },
      {
        jenis: 'note',
        labelJenis: 'Catatan',
        ref: '#004',
        judul: 'Proyektor aula 2 baru diperbaiki teknisi',
        meta: 'Info konteks',
      },
    ],
  },
  {
    id: 'transkrip',
    labelFormat: 'Transkrip Rapat',
    namaBerkas: 'Rekaman-Bimbingan.srt',
    baris: [
      {
        nomor: '#001',
        teks: '00:01:12 [Pembicara 1] Tolong revisi tabel lampiran dikumpulkan besok jam 10.',
        sorot: true,
      },
      {
        nomor: '#002',
        teks: '00:01:45 [Pembicara 2] Kita putuskan evaluasi akhir memakai 8 percakapan uji.',
      },
      { nomor: '#003', teks: '00:02:10 [Pembicara 1] Apakah skrip cadangan sudah diuji di VPS?' },
      {
        nomor: '#004',
        teks: '00:02:28 [Pembicara 2] Info: batas unggah audio disetel maksimal 25 MB.',
      },
    ],
    hasil: [
      {
        jenis: 'task',
        labelJenis: 'Tugas',
        ref: '#001',
        judul: 'Kumpulkan revisi tabel lampiran',
        meta: 'Tenggat: Besok, 10.00',
      },
      {
        jenis: 'decision',
        labelJenis: 'Keputusan',
        ref: '#002',
        judul: 'Evaluasi akhir memakai 8 percakapan uji',
        meta: 'Keputusan rapat',
      },
      {
        jenis: 'question',
        labelJenis: 'Pertanyaan',
        ref: '#003',
        judul: 'Apakah skrip cadangan sudah diuji di VPS?',
        meta: 'Perlu konfirmasi',
      },
      {
        jenis: 'note',
        labelJenis: 'Catatan',
        ref: '#004',
        judul: 'Batas unggah audio maksimal 25 MB',
        meta: 'Info teknis',
      },
    ],
  },
  {
    id: 'dialog',
    labelFormat: 'Dialog Polos',
    namaBerkas: 'Diskusi-Sprint.txt',
    baris: [
      {
        nomor: '#001',
        teks: 'Sari: Andi tolong rapikan halaman daftar proyek hari Jumat.',
        sorot: true,
      },
      { nomor: '#002', teks: 'Andi: Deal, tampilan kartu proyek dibuat tanpa angka teknis.' },
      { nomor: '#003', teks: 'Budi: Siapa yang pegang akun uji coba untuk demo dosen?' },
      { nomor: '#004', teks: 'Sari: FYI tautan tamu default menyembunyikan teks mentah.' },
    ],
    hasil: [
      {
        jenis: 'task',
        labelJenis: 'Tugas',
        ref: '#001',
        judul: 'Rapikan halaman daftar proyek',
        meta: 'PJ: Andi · Hari Jumat',
      },
      {
        jenis: 'decision',
        labelJenis: 'Keputusan',
        ref: '#002',
        judul: 'Kartu proyek tampil tanpa angka teknis',
        meta: 'Disepakati bersama',
      },
      {
        jenis: 'question',
        labelJenis: 'Pertanyaan',
        ref: '#003',
        judul: 'Siapa yang pegang akun uji coba demo dosen?',
        meta: 'Belum terjawab',
      },
      {
        jenis: 'note',
        labelJenis: 'Catatan',
        ref: '#004',
        judul: 'Tautan tamu menyembunyikan teks mentah',
        meta: 'Catatan privasi',
      },
    ],
  },
  {
    id: 'bebas',
    labelFormat: 'Catatan Bebas',
    namaBerkas: 'Notulen-Singkat.txt',
    baris: [
      {
        nomor: '#001',
        teks: 'Aku akan kirim draf bab 4 ke dosen pembimbing Senin depan.',
        sorot: true,
      },
      { nomor: '#002', teks: 'Disepakati jadwal presentasi internal dipindah ke pukul 14.00.' },
      { nomor: '#003', teks: 'Kapan ruang lab tersedia untuk uji coba perangkat?' },
      { nomor: '#004', teks: 'Penting: jangan masukkan berkas rahasia ke repositori publik.' },
    ],
    hasil: [
      {
        jenis: 'task',
        labelJenis: 'Tugas',
        ref: '#001',
        judul: 'Kirim draf bab 4 ke dosen pembimbing',
        meta: 'PJ: Pemilik · Senin depan',
      },
      {
        jenis: 'decision',
        labelJenis: 'Keputusan',
        ref: '#002',
        judul: 'Presentasi internal dipindah pukul 14.00',
        meta: 'Jadwal tetap',
      },
      {
        jenis: 'question',
        labelJenis: 'Pertanyaan',
        ref: '#003',
        judul: 'Kapan ruang lab tersedia untuk uji coba?',
        meta: 'Perlu dicek',
      },
      {
        jenis: 'note',
        labelJenis: 'Catatan',
        ref: '#004',
        judul: 'Jaga berkas rahasia tetap di luar repositori',
        meta: 'Pengingat penting',
      },
    ],
  },
];

const URL_PER_BABAK = [
  'notula.app/login',
  'notula.app/projects/new',
  'notula.app/projects/seminar-kp/sources/new',
  'notula.app/projects/seminar-kp/review',
];

const BATAS_BABAK = [0, 2800, 6200, 9600];
const TOTAL_DURASI = 14800;

const GAYA_LENCANA_JENIS: Record<ContohItemEkstraksi['jenis'], string> = {
  task: 'bg-[var(--proj-laut-soft)] text-[var(--proj-laut)] border-[var(--proj-laut)]',
  decision: 'bg-[var(--success-soft)] text-[var(--success)] border-[var(--success)]',
  question: 'bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]',
  note: 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)]',
};

function easeInOut(t: number): number {
  const k = Math.max(0, Math.min(1, t));
  return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * easeInOut(t);
}

export function DemoAlurNotula() {
  const [babakAktif, setBabakAktif] = useState(0);
  const sedangJalan =
    typeof window !== 'undefined' && window.matchMedia
      ? !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : true;
  const [indeksFormat, setIndeksFormat] = useState(0);
  const [sudahDiterima, setSudahDiterima] = useState(false);
  const [warnaLautDipilih, setWarnaLautDipilih] = useState(false);
  const [progresUnggah, setProgresUnggah] = useState(0);
  const [panjangKetik, setPanjangKetik] = useState(0);

  const jendelaRef = useRef<HTMLDivElement | null>(null);
  const kursorRef = useRef<SVGSVGElement | null>(null);
  const gelombangRef = useRef<HTMLDivElement | null>(null);
  const berkasSeretRef = useRef<HTMLDivElement | null>(null);
  const btnMasukRef = useRef<HTMLDivElement | null>(null);
  const warnaLautRef = useRef<HTMLSpanElement | null>(null);
  const keycapEnterRef = useRef<HTMLDivElement | null>(null);
  const dropzoneRef = useRef<HTMLDivElement | null>(null);
  const btnTerimaRef = useRef<HTMLButtonElement | null>(null);

  const waktuMsRef = useRef(0);
  const klikTerpicuRef = useRef({
    masuk: false,
    warna: false,
    enter: false,
    drop: false,
    terima: false,
  });

  const contohAktif = CONTOH_PERCAKAPAN[indeksFormat] ?? CONTOH_PERCAKAPAN[0]!;
  const teksNamaProyek = 'Kepanitiaan Seminar KP';

  const picuGelombang = (x: number, y: number) => {
    const el = gelombangRef.current;
    if (!el) return;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.classList.remove('aktif');
    el.getBoundingClientRect();
    el.classList.add('aktif');
  };

  const pusatRelatif = (el: HTMLElement | null) => {
    const jendela = jendelaRef.current;
    if (!el || !jendela) return { x: 240, y: 180 };
    const r = el.getBoundingClientRect();
    const rj = jendela.getBoundingClientRect();
    return {
      x: r.left - rj.left + r.width / 2,
      y: r.top - rj.top + r.height / 2,
    };
  };

  useEffect(() => {
    if (!sedangJalan) return;

    let frameId = 0;
    let frameTerakhir = performance.now();

    const resetKlik = () => {
      klikTerpicuRef.current = {
        masuk: false,
        warna: false,
        enter: false,
        drop: false,
        terima: false,
      };
    };

    const setKursor = (x: number, y: number, klik: boolean, tampil = true) => {
      const kursor = kursorRef.current;
      if (!kursor) return;
      kursor.style.opacity = tampil ? '1' : '0';
      kursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      kursor.classList.toggle('klik', klik);
    };

    const loop = (sekarang: number) => {
      const delta = Math.min(sekarang - frameTerakhir, 64);
      frameTerakhir = sekarang;

      waktuMsRef.current += delta;
      if (waktuMsRef.current >= TOTAL_DURASI) {
        waktuMsRef.current %= TOTAL_DURASI;
        resetKlik();
      }

      const t = waktuMsRef.current;
      const jendela = jendelaRef.current;
      const W = jendela?.clientWidth || 800;
      const H = jendela?.clientHeight || 440;

      if (t < 2800) {
        setBabakAktif(0);
        setWarnaLautDipilih(false);
        setSudahDiterima(false);
        if (berkasSeretRef.current) berkasSeretRef.current.style.opacity = '0';

        const posMasuk = pusatRelatif(btnMasukRef.current);
        const cx = lerp(W * 0.24, posMasuk.x, (t - 450) / 900);
        const cy = lerp(H * 0.28, posMasuk.y, (t - 450) / 900);
        const sedangKlik = t >= 1450 && t <= 1680;
        setKursor(cx, cy, sedangKlik);
        btnMasukRef.current?.classList.toggle('demo-ditekan', sedangKlik);
        if (t >= 1450 && !klikTerpicuRef.current.masuk) {
          klikTerpicuRef.current.masuk = true;
          picuGelombang(posMasuk.x, posMasuk.y);
        }
      } else if (t < 6200) {
        setBabakAktif(1);
        if (berkasSeretRef.current) berkasSeretRef.current.style.opacity = '0';

        const dt = t - 2800;
        const nKetik = Math.min(teksNamaProyek.length, Math.max(0, Math.floor((dt - 200) / 55)));
        setPanjangKetik(nKetik);

        const posLaut = pusatRelatif(warnaLautRef.current);
        const posEnter = pusatRelatif(keycapEnterRef.current);

        let cx = W * 0.45;
        let cy = H * 0.38;
        let sedangKlik = false;

        if (dt < 2150) {
          cx = lerp(W * 0.42, posLaut.x, (dt - 950) / 700);
          cy = lerp(H * 0.42, posLaut.y, (dt - 950) / 700);
          sedangKlik = dt >= 1750 && dt <= 1980;
          if (dt >= 1750 && !klikTerpicuRef.current.warna) {
            klikTerpicuRef.current.warna = true;
            picuGelombang(posLaut.x, posLaut.y);
            setWarnaLautDipilih(true);
          }
        } else {
          cx = lerp(posLaut.x, posEnter.x, (dt - 2150) / 600);
          cy = lerp(posLaut.y, posEnter.y, (dt - 2150) / 600);
          sedangKlik = dt >= 2850 && dt <= 3120;
          if (dt >= 2850 && !klikTerpicuRef.current.enter) {
            klikTerpicuRef.current.enter = true;
            picuGelombang(posEnter.x, posEnter.y);
          }
        }
        keycapEnterRef.current?.classList.toggle('demo-ditekan', dt >= 2850 && dt <= 3120);
        setKursor(cx, cy, sedangKlik);
      } else if (t < 9600) {
        setBabakAktif(2);
        const dt = t - 6200;
        const posDrop = pusatRelatif(dropzoneRef.current);
        const mulaiX = W * 0.14;
        const mulaiY = H * 0.18;
        const fraksiSeret = (dt - 250) / 1350;
        const cx = lerp(mulaiX, posDrop.x, fraksiSeret);
        const cy = lerp(mulaiY, posDrop.y, fraksiSeret);
        const sedangMenyeret = dt >= 200 && dt < 1650;

        const berkasEl = berkasSeretRef.current;
        if (berkasEl) {
          if (sedangMenyeret) {
            berkasEl.style.opacity = '1';
            berkasEl.style.transform = `translate3d(${cx - 65}px, ${cy - 18}px, 0) rotate(${lerp(-6, 0, fraksiSeret)}deg)`;
          } else {
            berkasEl.style.opacity = '0';
          }
        }

        if (dt >= 1650 && !klikTerpicuRef.current.drop) {
          klikTerpicuRef.current.drop = true;
          picuGelombang(posDrop.x, posDrop.y);
        }

        setKursor(cx, cy, sedangMenyeret);
        if (dt >= 1650) {
          const p = Math.min(100, Math.round(((dt - 1650) / 1350) * 100));
          setProgresUnggah(p);
        } else {
          setProgresUnggah(0);
        }
      } else {
        setBabakAktif(3);
        if (berkasSeretRef.current) berkasSeretRef.current.style.opacity = '0';

        const dt = t - 9600;
        const posTerima = pusatRelatif(btnTerimaRef.current);
        const cx = lerp(W * 0.52, posTerima.x, (dt - 650) / 850);
        const cy = lerp(H * 0.56, posTerima.y, (dt - 650) / 850);
        const sedangKlik = dt >= 1700 && dt <= 1940;

        setKursor(cx, cy, sedangKlik, dt < 2400);
        btnTerimaRef.current?.classList.toggle('demo-ditekan', sedangKlik);
        if (dt >= 1700 && !klikTerpicuRef.current.terima) {
          klikTerpicuRef.current.terima = true;
          picuGelombang(posTerima.x, posTerima.y);
        }
        setSudahDiterima(dt >= 1900);
      }

      frameId = window.requestAnimationFrame(loop);
    };

    frameId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frameId);
  }, [sedangJalan]);

  const pilihBabak = (indeks: number) => {
    waktuMsRef.current = BATAS_BABAK[indeks] ?? 0;
    klikTerpicuRef.current = {
      masuk: false,
      warna: false,
      enter: false,
      drop: false,
      terima: false,
    };
    setBabakAktif(indeks);
    if (indeks === 3) {
      setSudahDiterima(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="text-center">
        <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text)] sm:text-3xl">
          {TEKS_UI.publik.demoJudul}
        </h2>
        <p className="mx-auto mt-2.5 max-w-[56ch] text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
          {TEKS_UI.publik.demoSubjudul}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center">
          <div
            role="tablist"
            aria-label="Langkah alur penggunaan Notula"
            className="inline-flex flex-wrap justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-sm"
          >
            {TEKS_UI.publik.demoBabak.map((babak, indeks) => {
              const aktif = babakAktif === indeks;
              return (
                <button
                  key={babak.kode}
                  type="button"
                  role="tab"
                  aria-selected={aktif}
                  onClick={() => pilihBabak(indeks)}
                  className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition sm:text-sm ${
                    aktif
                      ? 'bg-[var(--action)] text-[var(--action-contrast)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`}
                >
                  <span className="font-mono-notula text-[11px] opacity-80">{babak.kode}</span>
                  <span>{babak.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tampilan Jendela Saja (Tanpa Background Luar) */}
      <div className="demo-jendela-pembungkus mt-7">
        <div ref={jendelaRef} className="demo-jendela-app">
          <div className="demo-topbar">
            <div className="demo-titik-jendela" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <div className="demo-url-bar">{URL_PER_BABAK[babakAktif]}</div>
            <div className="font-display text-xs font-semibold text-[var(--text)]">
              Notula<span className="text-[var(--brand-dot)]">.</span>
            </div>
          </div>

          <div className="demo-isi-jendela">
            {/* BABAK 1: MASUK */}
            {babakAktif === 0 ? (
              <div className="grid overflow-hidden rounded-xl border border-[var(--border)] md:grid-cols-2">
                <div className="flex flex-col justify-between gap-4 bg-[var(--auth-contrast-bg)] p-6 text-[var(--auth-contrast-ink)]">
                  <div>
                    <div className="font-display text-2xl font-semibold">
                      Notula<span className="text-[var(--brand-dot)]">.</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed opacity-80 sm:text-sm">
                      Ubah diskusi panjang jadi rencana kerja terukur per proyek.
                    </p>
                  </div>
                  <div className="rounded-lg border border-current/20 bg-white/10 p-3">
                    <div className="font-mono-notula text-[10px] opacity-75">
                      TINDAK LANJUT · Ref #002
                    </div>
                    <div className="mt-1 text-xs font-medium">Kumpulkan revisi tabel lampiran</div>
                  </div>
                </div>
                <div className="space-y-3 bg-[var(--surface)] p-6">
                  <h3 className="text-base font-semibold text-[var(--text)]">Masuk ke Notula</h3>
                  <div>
                    <span className="block text-xs text-[var(--text-muted)]">Alamat email</span>
                    <div className="mt-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text)]">
                      zidan@notula.id
                    </div>
                  </div>
                  <div>
                    <span className="block text-xs text-[var(--text-muted)]">Kata sandi</span>
                    <div className="mt-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text)]">
                      ••••••••••••
                    </div>
                  </div>
                  <div
                    ref={btnMasukRef}
                    className="inline-flex rounded-lg bg-[var(--action)] px-4 py-2 text-xs font-medium text-[var(--action-contrast)] transition"
                  >
                    Masuk
                  </div>
                </div>
              </div>
            ) : null}

            {/* BABAK 2: BUAT PROYEK */}
            {babakAktif === 1 ? (
              <div className="mx-auto w-full max-w-md space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-6">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text)]">
                    Buat proyek pertamamu
                  </h3>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Kelompokkan catatan diskusi, tugas, dan tenggat dalam satu ruang tenang.
                  </p>
                </div>
                <div>
                  <span className="block text-xs font-medium text-[var(--text-muted)]">
                    Nama proyek
                  </span>
                  <div className="mt-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]">
                    {teksNamaProyek.slice(0, panjangKetik)}
                    <span className="demo-kursor-ketik" />
                  </div>
                </div>
                <div>
                  <span className="block text-xs font-medium text-[var(--text-muted)]">
                    Warna penanda
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs">
                      <span className="h-2.5 w-2.5 rounded-full bg-[var(--proj-batu)]" />
                      Batu
                    </span>
                    <span
                      ref={warnaLautRef}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                        warnaLautDipilih
                          ? 'border-[var(--proj-laut)] bg-[var(--proj-laut-soft)] text-[var(--proj-laut)]'
                          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]'
                      }`}
                    >
                      <span className="h-2.5 w-2.5 rounded-full bg-[var(--proj-laut)]" />
                      Laut
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs">
                      <span className="h-2.5 w-2.5 rounded-full bg-[var(--proj-toska)]" />
                      Toska
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-[var(--text-muted)]">
                    Tekan Enter untuk langsung mulai
                  </span>
                  <div
                    ref={keycapEnterRef}
                    className="font-mono-notula rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text)] shadow-[2px_2px_0_var(--border-strong)] transition"
                  >
                    Enter ↵
                  </div>
                </div>
              </div>
            ) : null}

            {/* BABAK 3: UNGGAH CATATAN (DRAG & DROP) */}
            {babakAktif === 2 ? (
              <div className="mx-auto w-full max-w-lg space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-6">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--text)]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--proj-laut)]" />
                  <span>Kepanitiaan Seminar KP · Tambah Sumber Pertama</span>
                </div>
                <div
                  ref={dropzoneRef}
                  className={`rounded-xl border-2 border-dashed p-6 text-center transition ${
                    progresUnggah > 0
                      ? 'border-[var(--proj-laut)] bg-[var(--proj-laut-soft)]/30'
                      : 'border-[var(--border-strong)] bg-[var(--surface)]'
                  }`}
                >
                  <div className="text-sm font-medium text-[var(--text)]">
                    {progresUnggah > 0
                      ? 'catatan-rapat.txt diterima!'
                      : 'Tarik berkas catatan (.txt) ke sini'}
                  </div>
                  <div className="mt-1 text-xs text-[var(--text-muted)]">
                    Format percakapan dikenali otomatis di balik layar.
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[var(--text-muted)]">
                    <span>Menyusun catatan & mencari bukti kutipan...</span>
                    <span className="font-mono-notula">{progresUnggah}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--border)]">
                    <div
                      className="h-full bg-[var(--action)] transition-all duration-150"
                      style={{ width: `${progresUnggah}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {/* BABAK 4: VOILA! 4 JENIS PERCAKAPAN -> 4 HASIL EKSTRAKSI */}
            {babakAktif === 3 ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CONTOH_PERCAKAPAN.map((item, idx) => {
                      const dipilih = idx === indeksFormat;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setIndeksFormat(idx)}
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                            dipilih
                              ? 'border-[var(--action)] bg-[var(--action)] text-[var(--action-contrast)]'
                              : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]'
                          }`}
                        >
                          {item.labelFormat}
                        </button>
                      );
                    })}
                  </div>

                  {sudahDiterima ? (
                    <div className="demo-stempel-diterima">
                      <Check size={14} weight="bold" />
                      <span>VOILA · DITERIMA</span>
                    </div>
                  ) : (
                    <button
                      ref={btnTerimaRef}
                      type="button"
                      onClick={() => setSudahDiterima(true)}
                      className="rounded-lg bg-[var(--action)] px-3 py-1.5 text-xs font-medium text-[var(--action-contrast)] transition"
                    >
                      Terima Semua
                    </button>
                  )}
                </div>

                <div className="grid gap-4 lg:grid-cols-12">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5 lg:col-span-6">
                    <div className="font-mono-notula mb-2.5 text-[11px] font-medium text-[var(--text-muted)]">
                      {contohAktif.namaBerkas}
                    </div>
                    <div className="space-y-2">
                      {contohAktif.baris.map((b) => (
                        <div
                          key={b.nomor}
                          className={`flex gap-2.5 rounded-lg p-2 text-xs leading-relaxed ${
                            b.sorot
                              ? 'bg-[var(--highlight)] text-[var(--highlight-ink)]'
                              : 'bg-[var(--surface)] text-[var(--text)]'
                          }`}
                        >
                          <span className="font-mono-notula shrink-0 font-semibold opacity-75">
                            {b.nomor}
                          </span>
                          <span>{b.teks}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2 lg:col-span-6">
                    {contohAktif.hasil.map((kartu) => (
                      <div
                        key={kartu.ref}
                        className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${GAYA_LENCANA_JENIS[kartu.jenis]}`}
                            >
                              {kartu.labelJenis}
                            </span>
                            <span className="font-mono-notula text-[10px] text-[var(--text-muted)]">
                              Ref {kartu.ref}
                            </span>
                          </div>
                          <div className="mt-2 text-xs font-semibold text-[var(--text)]">
                            {kartu.judul}
                          </div>
                        </div>
                        <div className="mt-2 text-[11px] text-[var(--text-muted)]">{kartu.meta}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Berkas Drag & Drop Mengambang (Babak 3) */}
          <div ref={berkasSeretRef} className="demo-berkas-seret" aria-hidden="true">
            <FileText size={16} />
            <span>catatan-rapat.txt</span>
          </div>

          {/* Efek Gelombang Klik */}
          <div ref={gelombangRef} className="demo-gelombang-klik" aria-hidden="true" />

          {/* Kursor SVG Tulang Ikan */}
          <svg
            ref={kursorRef}
            className="demo-kursor"
            viewBox="0 0 44 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Halo putih agar tulang ikan tetap tegas di atas latar gelap maupun terang */}
            <g stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 22L13.5 11.5Q12 18.5 15.5 25L4 22Z" fill="#FFFFFF" />
              <line x1="14" y1="18.5" x2="33" y2="11.5" />
              <line x1="17.5" y1="12.5" x2="20" y2="21.5" />
              <line x1="22.5" y1="10" x2="25.5" y2="20.5" />
              <line x1="27.5" y1="8.8" x2="30" y2="17.8" />
              <path d="M33 11.5L40 4.5L37.8 10.2L41 15L33 11.5Z" fill="#FFFFFF" />
            </g>

            {/* Kepala ikan */}
            <path
              d="M4 22L13.5 11.5Q12 18.5 15.5 25L4 22Z"
              fill="#FFFFFF"
              stroke="#191918"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <circle cx="9.8" cy="19.2" r="1.4" fill="#191918" />

            {/* Tulang belakang */}
            <line
              x1="14"
              y1="18.5"
              x2="33"
              y2="11.5"
              stroke="#191918"
              strokeWidth="2.2"
              strokeLinecap="round"
            />

            {/* Tiga tulang rusuk (tengah paling panjang) */}
            <line
              x1="17.5"
              y1="12.5"
              x2="20"
              y2="21.5"
              stroke="#191918"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="22.5"
              y1="10"
              x2="25.5"
              y2="20.5"
              stroke="#191918"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="27.5"
              y1="8.8"
              x2="30"
              y2="17.8"
              stroke="#191918"
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* Ekor bercabang */}
            <path
              d="M33 11.5L40 4.5L37.8 10.2L41 15L33 11.5Z"
              fill="#FFFFFF"
              stroke="#191918"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* 2 Kucing Menggantung dengan Kedua Tangan Memegang Tepi Bawah & Ekor Bergoyang */}
        <svg
          className="demo-kucing-menggantung"
          viewBox="0 0 210 76"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <g transform="translate(8, 0)">
            <path
              className="demo-ekor-kiri"
              d="M44 46 C44 62, 26 68, 22 58"
              stroke="var(--border-strong)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M20 12 H68 L64 46 Q44 52 24 46 Z"
              fill="#191918"
              stroke="var(--border-strong)"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M22 24 L26 8 L36 16 Q44 13 52 16 L62 8 L66 24"
              fill="#191918"
              stroke="var(--border-strong)"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <circle cx="37" cy="24" r="3.6" fill="#FFFFFF" />
            <circle cx="38.5" cy="24" r="1.7" fill="#191918" />
            <circle cx="53" cy="24" r="3.6" fill="#FFFFFF" />
            <circle cx="54.5" cy="24" r="1.7" fill="#191918" />
            <rect
              x="16"
              y="0"
              width="13"
              height="12"
              rx="5.5"
              fill="#191918"
              stroke="var(--border-strong)"
              strokeWidth="2.2"
            />
            <rect
              x="59"
              y="0"
              width="13"
              height="12"
              rx="5.5"
              fill="#191918"
              stroke="var(--border-strong)"
              strokeWidth="2.2"
            />
          </g>

          <g transform="translate(108, 0)">
            <path
              className="demo-ekor-kanan"
              d="M46 46 C48 64, 68 68, 72 56"
              stroke="var(--border-strong)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M20 12 H68 L64 46 Q44 52 24 46 Z"
              fill="#FFFFFF"
              stroke="var(--border-strong)"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M22 24 L26 8 L36 16 Q44 13 52 16 L62 8 L66 24"
              fill="#FFFFFF"
              stroke="var(--border-strong)"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path d="M53 16 L61 9 L64 23 L53 23 Z" fill="#191918" />
            <circle cx="36" cy="24" r="2.4" fill="#191918" />
            <circle cx="52" cy="24" r="2.4" fill="#191918" />
            <path
              d="M41 28 Q44 31 47 28"
              stroke="#191918"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <rect
              x="16"
              y="0"
              width="13"
              height="12"
              rx="5.5"
              fill="#FFFFFF"
              stroke="var(--border-strong)"
              strokeWidth="2.2"
            />
            <rect
              x="59"
              y="0"
              width="13"
              height="12"
              rx="5.5"
              fill="#FFFFFF"
              stroke="var(--border-strong)"
              strokeWidth="2.2"
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
