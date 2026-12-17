import type { ReactNode } from 'react';
import { TEKS_UI } from '../../strings/id.js';
import '../../styles/respon-status.css';

export type KodeResponStatus = keyof typeof TEKS_UI.responStatus;

interface PropsResponStatus {
  status: KodeResponStatus;
  judul?: string;
  deskripsi?: string;
  tampilkanKode?: boolean;
  ukuran?: 'ringkas' | 'penuh';
  tagJudul?: 'h1' | 'h2';
  children?: ReactNode;
}

/**
 * Kepala & badan ringkas Shiro (kucing putih bertelinga kanan hitam),
 * mengikuti gaya editorial cartoonize di maskot-shiro.svg.
 */
function KepalaShiro({
  x = 0,
  y = 0,
  skala = 1,
  ekspresi = 'bingung',
}: {
  x?: number;
  y?: number;
  skala?: number;
  ekspresi?: 'bingung' | 'santai' | 'kaget' | 'tidur';
}) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${skala})`}>
      {/* Telinga kiri putih */}
      <path
        d="M-36 -16 L-41 -52 C-41.5 -57 -36 -59 -31 -55 L-9 -34 Z"
        fill="var(--maskot-bulu)"
        stroke="var(--maskot-tinta)"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M-32 -23 L-35 -46 C-35 -49 -32 -50 -29 -48 L-16 -35 Z" fill="var(--maskot-pipi)" />
      {/* Telinga kanan hitam */}
      <path
        d="M9 -34 L31 -55 C36 -59 41.5 -57 41 -52 L36 -16 Z"
        fill="var(--maskot-kuro)"
        stroke="var(--maskot-rim)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Kepala bulat chibi */}
      <path
        d="M-46 0 C-46 -28 -25 -39 0 -39 C25 -39 46 -28 46 0 C46 24 28 34 0 34 C-28 34 -46 24 -46 0 Z"
        fill="var(--maskot-bulu)"
        stroke="var(--maskot-tinta)"
        strokeWidth="2.5"
      />
      {/* Pipi merah muda */}
      <ellipse cx="-28" cy="10" rx="8" ry="4.5" fill="var(--maskot-pipi)" />
      <ellipse cx="28" cy="10" rx="8" ry="4.5" fill="var(--maskot-pipi)" />

      {/* Mata sesuai ekspresi */}
      {ekspresi === 'tidur' ? (
        <g stroke="var(--maskot-tinta)" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M-24 0 Q-17 5 -10 0" />
          <path d="M10 0 Q17 5 24 0" />
        </g>
      ) : (
        <g>
          <circle cx="-18" cy="-1" r="6.8" fill="var(--maskot-tinta)" />
          <circle cx="-15.8" cy="-3.2" r="2.3" fill="var(--maskot-bulu)" />
          <circle cx="18" cy="-1" r="6.8" fill="var(--maskot-tinta)" />
          <circle cx="20.2" cy="-3.2" r="2.3" fill="var(--maskot-bulu)" />
          {ekspresi === 'kaget' && (
            <>
              <path
                d="M-26 -13 L-11 -10"
                stroke="var(--maskot-tinta)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M26 -13 L11 -10"
                stroke="var(--maskot-tinta)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </>
          )}
        </g>
      )}

      {/* Hidung & mulut */}
      <path d="M-3 6 Q0 4.5 3 6 Q2.5 9.5 0 10.2 Q-2.5 9.5 -3 6 Z" fill="var(--maskot-tinta)" />
      {ekspresi === 'bingung' ? (
        <path
          d="M-6 15 Q0 12 6 15"
          fill="none"
          stroke="var(--maskot-tinta)"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      ) : ekspresi === 'kaget' ? (
        <ellipse
          cx="0"
          cy="16"
          rx="4"
          ry="4.8"
          fill="var(--maskot-pipi)"
          stroke="var(--maskot-tinta)"
          strokeWidth="2"
        />
      ) : (
        <path
          d="M-9 13 Q-4.5 19 0 12.5 Q4.5 19 9 13"
          fill="none"
          stroke="var(--maskot-tinta)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}

      {/* Kumis */}
      <path
        d="M-54 1 L-42 3 M-55 8 L-42 8 M42 3 L54 1 M42 8 L55 8"
        stroke="var(--maskot-tinta)"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </g>
  );
}

/**
 * Kepala ringkas Kuro (kucing hitam senyum jail) dengan garis rim kontras untuk mode Gelap.
 */
function KepalaKuro({
  x = 0,
  y = 0,
  skala = 1,
  ekspresi = 'jail',
}: {
  x?: number;
  y?: number;
  skala?: number;
  ekspresi?: 'jail' | 'curiga' | 'tidur';
}) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${skala})`}>
      <path
        d="M-36 -16 L-41 -52 C-41.5 -57 -36 -59 -31 -55 L-9 -34 Z"
        fill="var(--maskot-kuro)"
        stroke="var(--maskot-rim)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M-32 -23 L-35 -46 L-17 -35 Z" fill="var(--maskot-kuro-telinga)" />
      <path
        d="M9 -34 L31 -55 C36 -59 41.5 -57 41 -52 L36 -16 Z"
        fill="var(--maskot-kuro)"
        stroke="var(--maskot-rim)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M17 -35 L35 -46 L32 -23 Z" fill="var(--maskot-kuro-telinga)" />

      <path
        d="M-46 0 C-46 -28 -25 -39 0 -39 C25 -39 46 -28 46 0 C46 24 28 34 0 34 C-28 34 -46 24 -46 0 Z"
        fill="var(--maskot-kuro)"
        stroke="var(--maskot-rim)"
        strokeWidth="2"
      />

      {ekspresi === 'tidur' ? (
        <g stroke="var(--maskot-bulu)" strokeWidth="2.3" strokeLinecap="round" fill="none">
          <path d="M-24 1 Q-17 6 -10 1" />
          <path d="M10 1 Q17 6 24 1" />
        </g>
      ) : (
        <g>
          {/* Alis khas Kuro */}
          <path
            d="M-26 -14 L-11 -10"
            stroke="var(--maskot-bulu)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d={ekspresi === 'curiga' ? 'M11 -10 L26 -14' : 'M10 -10 Q18 -17 26 -12'}
            stroke="var(--maskot-bulu)"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="-18" cy="-1" r="7.2" fill="var(--maskot-bulu)" />
          <circle cx="-20" cy="-0.5" r="3.6" fill="var(--maskot-tinta)" />
          <circle cx="18" cy="-1" r="7.2" fill="var(--maskot-bulu)" />
          <circle cx="16" cy="-0.5" r="3.6" fill="var(--maskot-tinta)" />
        </g>
      )}

      <path d="M-3 6 Q0 4.5 3 6 Q2.5 9.5 0 10.2 Q-2.5 9.5 -3 6 Z" fill="var(--maskot-bulu)" />
      {ekspresi === 'tidur' ? (
        <path
          d="M-6 15 Q0 18 6 15"
          fill="none"
          stroke="var(--maskot-bulu)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <g>
          <path
            d="M-12 13 C-3 22 9 19 16 12"
            fill="none"
            stroke="var(--maskot-bulu)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {ekspresi === 'jail' && (
            <path d="M-6 16.5 L-3.5 22 L-0.5 17.5 Z" fill="var(--maskot-bulu)" />
          )}
        </g>
      )}
    </g>
  );
}

function Adegan404() {
  return (
    <div className="relative mx-auto flex items-center justify-center gap-2 py-2 sm:gap-4">
      <span className="respon-status-angka-komik text-6xl leading-none sm:text-7xl">4</span>

      {/* Kardus terbuka di tengah dengan Shiro mengintip & Kuro menyembul dari angka 4 kanan */}
      <div className="relative h-36 w-52 sm:h-40 sm:w-60">
        <svg
          viewBox="0 0 240 160"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label="Shiro mengintip bingung dari dalam kardus bertuliskan 404 sementara Kuro menyembul usil di sampingnya"
        >
          {/* Bayangan alas */}
          <ellipse cx="115" cy="146" rx="78" ry="8" fill="var(--maskot-bayangan)" />

          {/* Kuro menyembul dari belakang angka 4 kanan menempel ke sisi kardus */}
          <g className="rs-anim-miring">
            <KepalaKuro x={182} y={76} skala={0.56} ekspresi="jail" />
            <ellipse
              cx="162"
              cy="96"
              rx="8"
              ry="6"
              fill="var(--maskot-kuro)"
              stroke="var(--maskot-rim)"
              strokeWidth="1.8"
            />
          </g>

          {/* Tutup belakang kardus */}
          <polygon
            points="44,76 62,56 154,56 142,76"
            fill="var(--maskot-kardus-gelap)"
            stroke="var(--maskot-tinta)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          {/* Shiro mengintip bingung dari dalam kardus */}
          <g className="rs-anim-apung">
            <KepalaShiro x={98} y={62} skala={0.62} ekspresi="bingung" />
            {/* Cakar kecil Shiro memegang bibir kardus */}
            <ellipse
              cx="74"
              cy="79"
              rx="8"
              ry="5"
              fill="var(--maskot-bulu)"
              stroke="var(--maskot-tinta)"
              strokeWidth="2"
            />
            <ellipse
              cx="122"
              cy="79"
              rx="8"
              ry="5"
              fill="var(--maskot-bulu)"
              stroke="var(--maskot-tinta)"
              strokeWidth="2"
            />
          </g>

          {/* Tanda tanya kuning kecil naik turun */}
          <g className="rs-anim-apung">
            <circle
              cx="140"
              cy="24"
              r="12"
              fill="var(--maskot-aksen)"
              stroke="var(--maskot-tinta)"
              strokeWidth="2"
            />
            <text
              x="140"
              y="29"
              textAnchor="middle"
              fontSize="15"
              fontWeight="800"
              fill="var(--maskot-tinta)"
            >
              ?
            </text>
          </g>

          {/* Badan kardus depan agak penyok */}
          <path
            d="M42 78 L148 78 L152 104 L145 138 L46 138 L40 105 Z"
            fill="var(--maskot-kardus)"
            stroke="var(--maskot-tinta)"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Lipatan penyok & tulang ikan di sudut */}
          <path
            d="M42 78 L30 92 L43 96 M148 78 L161 90 L149 95"
            fill="var(--maskot-kardus-gelap)"
            stroke="var(--maskot-tinta)"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Ikon tulang ikan kecil tergambar di kardus */}
          <g stroke="var(--maskot-tinta)" strokeWidth="1.8" strokeLinecap="round" fill="none">
            <line x1="78" y1="112" x2="112" y2="112" />
            <line x1="88" y1="106" x2="88" y2="118" />
            <line x1="96" y1="106" x2="96" y2="118" />
            <line x1="104" y1="106" x2="104" y2="118" />
            <polygon points="78,112 70,107 70,117" fill="var(--maskot-bulu)" />
            <polygon points="112,112 119,107 119,117" fill="var(--maskot-bulu)" />
          </g>
        </svg>
      </div>

      <span className="respon-status-angka-komik text-6xl leading-none sm:text-7xl">4</span>
    </div>
  );
}

function AdeganKucing({ status }: { status: KodeResponStatus }) {
  if (status === '404') {
    return <Adegan404 />;
  }

  // 401: Kuro satpam bertopi & senter + Shiro bingung
  if (status === '401') {
    return (
      <svg
        viewBox="0 0 240 155"
        className="mx-auto h-36 w-56"
        role="img"
        aria-label="Kuro bergaya satpam memegang senter dan papan stop sementara Shiro mengintip"
      >
        <ellipse cx="120" cy="142" rx="76" ry="7" fill="var(--maskot-bayangan)" />
        {/* Shiro mengintip di belakang */}
        <KepalaShiro x={76} y={78} skala={0.58} ekspresi="bingung" />
        {/* Kuro satpam di depan */}
        <g className="rs-anim-apung">
          <ellipse
            cx="132"
            cy="118"
            rx="28"
            ry="22"
            fill="var(--maskot-kuro)"
            stroke="var(--maskot-rim)"
            strokeWidth="2"
          />
          <KepalaKuro x={132} y={74} skala={0.68} ekspresi="curiga" />
          {/* Topi satpam mini */}
          <path
            d="M112 42 L152 42 L148 28 L116 28 Z"
            fill="var(--maskot-kuro-telinga)"
            stroke="var(--maskot-rim)"
            strokeWidth="2"
          />
          <rect
            x="108"
            y="40"
            width="48"
            height="6"
            rx="3"
            fill="var(--maskot-aksen)"
            stroke="var(--maskot-tinta)"
            strokeWidth="1.8"
          />
          {/* Senter menyala */}
          <polygon points="164,86 218,64 218,112" fill="var(--maskot-aksen)" opacity="0.55" />
          <rect
            x="146"
            y="84"
            width="22"
            height="10"
            rx="3"
            fill="var(--maskot-bulu)"
            stroke="var(--maskot-tinta)"
            strokeWidth="2"
          />
        </g>
      </svg>
    );
  }

  // 403: Kuro di depan pintu KHUSUS PEMILIK + pita kuning bergoyang
  if (status === '403') {
    return (
      <svg
        viewBox="0 0 240 155"
        className="mx-auto h-36 w-56"
        role="img"
        aria-label="Kuro berjaga di depan pintu bertuliskan khusus pemilik"
      >
        <rect
          x="74"
          y="18"
          width="92"
          height="118"
          rx="8"
          fill="var(--surface)"
          stroke="var(--maskot-tinta)"
          strokeWidth="2.4"
        />
        <rect
          x="84"
          y="30"
          width="72"
          height="20"
          rx="4"
          fill="var(--maskot-aksen)"
          stroke="var(--maskot-tinta)"
          strokeWidth="1.8"
        />
        <text
          x="120"
          y="44"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="800"
          fill="var(--maskot-tinta)"
        >
          KHUSUS PEMILIK
        </text>
        <g className="rs-anim-miring">
          <KepalaKuro x={120} y={88} skala={0.62} ekspresi="curiga" />
        </g>
        <path
          d="M36 122 L204 114"
          stroke="var(--maskot-aksen)"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="M36 122 L204 114"
          stroke="var(--maskot-tinta)"
          strokeWidth="2"
          strokeDasharray="10 10"
        />
      </svg>
    );
  }

  // 502 / 503: Shiro & Kuro tidur nyenyak dengan Zzz
  if (status === '502' || status === '503') {
    return (
      <svg
        viewBox="0 0 240 155"
        className="mx-auto h-36 w-56"
        role="img"
        aria-label="Shiro dan Kuro tidur pulas di atas bantal catatan"
      >
        <ellipse cx="120" cy="140" rx="84" ry="8" fill="var(--maskot-bayangan)" />
        {/* Bantal buku catatan */}
        <rect
          x="44"
          y="108"
          width="152"
          height="28"
          rx="12"
          fill="var(--surface)"
          stroke="var(--maskot-tinta)"
          strokeWidth="2.4"
        />
        <g className="rs-anim-tidur">
          <KepalaShiro x={88} y={92} skala={0.62} ekspresi="tidur" />
          <KepalaKuro x={152} y={94} skala={0.58} ekspresi="tidur" />
        </g>
        <text
          x="104"
          y="42"
          fontSize="14"
          fontWeight="800"
          fill="var(--text-muted)"
          className="rs-anim-zzz"
        >
          Zzz
        </text>
      </svg>
    );
  }

  // 500: Shiro & Kuro pakai helm proyek di depan kabel terputus
  if (status === '500') {
    return (
      <svg
        viewBox="0 0 240 155"
        className="mx-auto h-36 w-56"
        role="img"
        aria-label="Shiro dan Kuro memakai helm proyek memeriksa gangguan server"
      >
        <ellipse cx="120" cy="142" rx="80" ry="7" fill="var(--maskot-bayangan)" />
        <KepalaShiro x={84} y={92} skala={0.62} ekspresi="kaget" />
        {/* Helm kuning Shiro */}
        <path
          d="M56 70 C58 50 110 50 112 70 Z"
          fill="var(--maskot-aksen)"
          stroke="var(--maskot-tinta)"
          strokeWidth="2.2"
        />
        <KepalaKuro x={156} y={94} skala={0.6} ekspresi="curiga" />
        <path
          d="M128 72 C130 52 182 52 184 72 Z"
          fill="var(--maskot-aksen)"
          stroke="var(--maskot-tinta)"
          strokeWidth="2.2"
        />
        {/* Kabel terputus */}
        <path
          d="M32 132 Q60 120 82 134"
          fill="none"
          stroke="var(--maskot-tinta)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M158 134 Q180 120 208 132"
          fill="none"
          stroke="var(--maskot-tinta)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="120" cy="40" r="6" fill="var(--maskot-bayangan)" className="rs-anim-zzz" />
      </svg>
    );
  }

  // 409: Tarik-tambang kertas tugas antara Shiro dan Kuro
  if (status === '409') {
    return (
      <svg
        viewBox="0 0 240 155"
        className="mx-auto h-36 w-56"
        role="img"
        aria-label="Shiro dan Kuro saling menarik satu lembar tugas yang sama"
      >
        <ellipse cx="120" cy="142" rx="80" ry="7" fill="var(--maskot-bayangan)" />
        <KepalaShiro x={66} y={84} skala={0.6} ekspresi="kaget" />
        <KepalaKuro x={174} y={84} skala={0.6} ekspresi="jail" />
        <g className="rs-anim-getar">
          <rect
            x="96"
            y="68"
            width="48"
            height="58"
            rx="5"
            fill="var(--surface)"
            stroke="var(--maskot-tinta)"
            strokeWidth="2.4"
          />
          <line
            x1="106"
            y1="84"
            x2="134"
            y2="84"
            stroke="var(--maskot-tinta)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="106"
            y1="96"
            x2="130"
            y2="96"
            stroke="var(--maskot-tinta)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path d="M120 44 L123 52 L131 54 L123 56 L120 64 L117 56 L109 54 L117 52 Z" fill="var(--maskot-aksen)" stroke="var(--maskot-tinta)" strokeWidth="1.6" />
        </g>
      </svg>
    );
  }

  // 413: Shiro menahan tumpukan kertas oleng
  if (status === '413') {
    return (
      <svg
        viewBox="0 0 240 155"
        className="mx-auto h-36 w-56"
        role="img"
        aria-label="Shiro menahan tumpukan berkas yang terlalu tinggi"
      >
        <ellipse cx="120" cy="142" rx="74" ry="7" fill="var(--maskot-bayangan)" />
        <KepalaShiro x={78} y={92} skala={0.62} ekspresi="kaget" />
        <g className="rs-anim-oleng">
          <rect x="114" y="34" width="66" height="18" rx="4" fill="var(--surface)" stroke="var(--maskot-tinta)" strokeWidth="2.2" />
          <rect x="110" y="54" width="68" height="18" rx="4" fill="var(--maskot-aksen)" stroke="var(--maskot-tinta)" strokeWidth="2.2" />
          <rect x="116" y="74" width="66" height="18" rx="4" fill="var(--surface)" stroke="var(--maskot-tinta)" strokeWidth="2.2" />
          <rect x="112" y="94" width="68" height="18" rx="4" fill="var(--surface)" stroke="var(--maskot-tinta)" strokeWidth="2.2" />
        </g>
      </svg>
    );
  }

  // 504: Shiro menatap jam berputar cepat
  if (status === '504') {
    return (
      <svg
        viewBox="0 0 240 155"
        className="mx-auto h-36 w-56"
        role="img"
        aria-label="Shiro menunggu di bawah jam dinding yang berputar"
      >
        <ellipse cx="120" cy="142" rx="74" ry="7" fill="var(--maskot-bayangan)" />
        <circle cx="130" cy="44" r="24" fill="var(--surface)" stroke="var(--maskot-tinta)" strokeWidth="2.4" />
        <line x1="130" y1="44" x2="130" y2="27" stroke="var(--maskot-tinta)" strokeWidth="2.4" strokeLinecap="round" className="rs-anim-jarum" />
        <line x1="130" y1="44" x2="142" y2="44" stroke="var(--maskot-tinta)" strokeWidth="2.2" strokeLinecap="round" />
        <KepalaShiro x={92} y={96} skala={0.64} ekspresi="bingung" />
      </svg>
    );
  }

  // offline: Kabel Wi-Fi terputus berayun + Kuro
  if (status === 'offline') {
    return (
      <svg
        viewBox="0 0 240 155"
        className="mx-auto h-36 w-56"
        role="img"
        aria-label="Kuro memegang kabel jaringan yang terlepas"
      >
        <ellipse cx="120" cy="142" rx="74" ry="7" fill="var(--maskot-bayangan)" />
        <KepalaKuro x={94} y={90} skala={0.64} ekspresi="curiga" />
        <g className="rs-anim-ayun">
          <path d="M162 24 C162 60 152 80 166 102" fill="none" stroke="var(--maskot-tinta)" strokeWidth="3" strokeLinecap="round" />
          <rect x="158" y="100" width="16" height="14" rx="3" fill="var(--maskot-aksen)" stroke="var(--maskot-tinta)" strokeWidth="2" />
        </g>
      </svg>
    );
  }

  // Default / 400 / 422 / 429 / empty states: Shiro & Kuro ramah dengan bintang aksen
  const pakaiKuro = status === '422' || status === '429';
  return (
    <svg
      viewBox="0 0 240 150"
      className="mx-auto h-32 w-52"
      role="img"
      aria-label="Ilustrasi maskot Shiro dan Kuro Notula"
    >
      <ellipse cx="120" cy="138" rx="72" ry="7" fill="var(--maskot-bayangan)" />
      <path
        d="M46 34 L48.8 41.2 L56 44 L48.8 46.8 L46 54 L43.2 46.8 L36 44 L43.2 41.2 Z"
        fill="var(--maskot-aksen)"
        stroke="var(--maskot-tinta)"
        strokeWidth="1.8"
        strokeLinejoin="round"
        className="rs-anim-apung"
      />
      {pakaiKuro ? (
        <g className="rs-anim-miring">
          <KepalaKuro x={120} y={84} skala={0.78} ekspresi="curiga" />
        </g>
      ) : (
        <g className="rs-anim-apung">
          <KepalaShiro
            x={status === 'selesai_koreksi' || status === 'kosong_proyek' ? 96 : 120}
            y={84}
            skala={0.74}
            ekspresi={status === 'selesai_koreksi' ? 'santai' : 'bingung'}
          />
          {(status === 'selesai_koreksi' || status === 'kosong_proyek') && (
            <KepalaKuro x={156} y={90} skala={0.6} ekspresi="jail" />
          )}
        </g>
      )}
    </svg>
  );
}

export function ResponStatus({
  status,
  judul,
  deskripsi,
  tampilkanKode = true,
  ukuran = 'penuh',
  tagJudul = 'h2',
  children,
}: PropsResponStatus) {
  const teks = TEKS_UI.responStatus[status];
  const tampilkanLencana = tampilkanKode && Boolean(teks.kode);
  const TagJudul = tagJudul;

  return (
    <div
      className={
        ukuran === 'ringkas'
          ? 'mx-auto flex max-w-md flex-col items-center px-4 py-6 text-center'
          : 'respon-status-panggung mx-auto flex max-w-lg flex-col items-center rounded-2xl p-6 text-center sm:p-8'
      }
      data-status-respon={status}
    >
      <AdeganKucing status={status} />

      {tampilkanLencana && (
        <span className="respon-status-lencana-kode mt-2 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium">
          {teks.kode}
        </span>
      )}

      <TagJudul className="mt-3 text-lg font-semibold text-[var(--text)] sm:text-xl">
        {judul ?? teks.judul}
      </TagJudul>
      <p className="mt-1.5 max-w-[44ch] text-sm leading-relaxed text-[var(--text-muted)]">
        {deskripsi ?? teks.isi}
      </p>

      {children && <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">{children}</div>}
    </div>
  );
}
