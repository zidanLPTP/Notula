import { useId } from 'react';
import { useTema } from '../hooks/useTema.js';
import { TEKS_UI } from '../strings/id.js';

const SUDUT_SINAR = [0, 45, 90, 135, 180, 225, 270, 315];

export function TombolTema() {
  const { tema, gantiTema } = useTema();
  const isGelap = tema === 'dark';
  const maskId = useId();
  const label = isGelap ? TEKS_UI.ubahKeTerang : TEKS_UI.ubahKeGelap;

  return (
    <button
      type="button"
      onClick={(e) => gantiTema(e.currentTarget)}
      aria-label={label}
      title={label}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-[transform,background-color,border-color] duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--border-strong)] active:scale-[0.96] md:h-9 md:w-9"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="notula-ikon-tema"
        style={{ transform: isGelap ? 'rotate(0deg)' : 'rotate(-16deg)' }}
      >
        <mask id={maskId}>
          <rect x="0" y="0" width="24" height="24" fill="white" />
          <circle
            cx={isGelap ? 24 : 15.6}
            cy={isGelap ? 4 : 8.4}
            r={isGelap ? 5.2 : 6.4}
            fill="black"
            className="notula-ikon-tema-mask"
          />
        </mask>

        {/* Cakram utama (Matahari penuh di mode gelap, Bulan sabit di mode terang) */}
        <circle
          cx="12"
          cy="12"
          r={isGelap ? 4.6 : 7.2}
          fill="currentColor"
          mask={`url(#${maskId})`}
          className="notula-ikon-tema-inti"
        />

        {/* 8 garis sinar matahari */}
        <g
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="notula-ikon-tema-sinar"
          style={{
            opacity: isGelap ? 1 : 0,
            transform: isGelap ? 'scale(1)' : 'scale(0.35)',
            transformOrigin: '12px 12px',
          }}
        >
          {SUDUT_SINAR.map((deg) => (
            <line
              key={deg}
              x1="12"
              y1="2.4"
              x2="12"
              y2="4.4"
              transform={`rotate(${deg} 12 12)`}
            />
          ))}
        </g>
      </svg>
    </button>
  );
}
