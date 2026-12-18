import type { ItemKind } from '@notula/shared';

interface PropsIkon {
  size?: number;
  className?: string;
}

function dasarSvg(size: number, className: string) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
    className: `shrink-0 ${className}`.trim(),
  };
}

/** Kotak tugas editorial dengan centang tegas */
export function IkonTugas({ size = 16, className = '' }: PropsIkon) {
  return (
    <svg {...dasarSvg(size, className)}>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M8.5 12.2L11 14.7L15.8 9.5" />
    </svg>
  );
}

/** Palu/stempel kesepakatan ringkas khas keputusan rapat */
export function IkonKeputusan({ size = 16, className = '' }: PropsIkon) {
  return (
    <svg {...dasarSvg(size, className)}>
      <path d="M12 3.5L19 7.5V16.5L12 20.5L5 16.5V7.5L12 3.5Z" />
      <path d="M9 12.2L11.2 14.4L15.4 9.8" />
    </svg>
  );
}

/** Gelembung tanya dengan tanda tanya terbuka */
export function IkonPertanyaan({ size = 16, className = '' }: PropsIkon) {
  return (
    <svg {...dasarSvg(size, className)}>
      <path d="M5 18.5L6.2 14.8A7.5 7.5 0 1 1 10.2 18.4L5 18.5Z" />
      <path d="M10.2 9.6A2.1 2.1 0 0 1 14.2 10.3C14.2 11.7 12.2 12.1 12.2 13.4" />
      <circle cx="12.2" cy="15.8" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Lembar catatan berlipat sudut */
export function IkonCatatan({ size = 16, className = '' }: PropsIkon) {
  return (
    <svg {...dasarSvg(size, className)}>
      <path d="M6 3.5H14.5L18.5 7.5V20.5H6V3.5Z" />
      <path d="M14.5 3.5V7.5H18.5" />
      <path d="M9 12H15" />
      <path d="M9 15.5H13.5" />
    </svg>
  );
}

/** Gelembung percakapan dua baris */
export function IkonSumberChat({ size = 16, className = '' }: PropsIkon) {
  return (
    <svg {...dasarSvg(size, className)}>
      <path d="M4.5 6.5A2.5 2.5 0 0 1 7 4H17A2.5 2.5 0 0 1 19.5 6.5V13.5A2.5 2.5 0 0 1 17 16H9L5 19.5V6.5Z" />
      <path d="M8.5 9H15.5" />
      <path d="M8.5 12H13" />
    </svg>
  );
}

/** Berkas teks atau dokumen catatan */
export function IkonSumberDokumen({ size = 16, className = '' }: PropsIkon) {
  return (
    <svg {...dasarSvg(size, className)}>
      <path d="M6 3.5H14L18.5 8V20.5H6V3.5Z" />
      <path d="M14 3.5V8H18.5" />
      <path d="M9 12.5H15.5" />
      <path d="M9 16H14" />
    </svg>
  );
}

/** Gelombang suara rekaman rapat */
export function IkonSumberAudio({ size = 16, className = '' }: PropsIkon) {
  return (
    <svg {...dasarSvg(size, className)}>
      <path d="M4.5 10V14" />
      <path d="M8.2 7V17" />
      <path d="M12 4.5V19.5" />
      <path d="M15.8 7.5V16.5" />
      <path d="M19.5 10.5V13.5" />
    </svg>
  );
}

/** Mesin bawaan di perangkat (perisai/laptop lokal ringkas) */
export function IkonMesinBawaan({ size = 16, className = '' }: PropsIkon) {
  return (
    <svg {...dasarSvg(size, className)}>
      <rect x="4.5" y="5" width="15" height="10.5" rx="2" />
      <path d="M2.5 18.5H21.5" />
      <path d="M9.5 10.3L11.2 12L14.8 8.4" />
    </svg>
  );
}

/** Pemeriksaan lanjutan (kaca pembesar teliti dengan kilau) */
export function IkonPemeriksaanLanjutan({ size = 16, className = '' }: PropsIkon) {
  return (
    <svg {...dasarSvg(size, className)}>
      <circle cx="10.5" cy="10.5" r="5.5" />
      <path d="M14.8 14.8L19.5 19.5" />
      <path d="M18 4.5V7.5" />
      <path d="M16.5 6H19.5" />
    </svg>
  );
}

/** Mode hemat cadangan lokal (daun/perisai hemat) */
export function IkonModeHemat({ size = 16, className = '' }: PropsIkon) {
  return (
    <svg {...dasarSvg(size, className)}>
      <path d="M12 3.5L19 6.5V11.8C19 16.1 16 19.4 12 20.8C8 19.4 5 16.1 5 11.8V6.5L12 3.5Z" />
      <path d="M9.5 12.2L11.3 14L14.8 10.2" />
    </svg>
  );
}

export function IkonJenisItem({
  jenis,
  size = 14,
  className = '',
}: {
  jenis: ItemKind;
  size?: number;
  className?: string;
}) {
  switch (jenis) {
    case 'task':
      return <IkonTugas size={size} className={className} />;
    case 'decision':
      return <IkonKeputusan size={size} className={className} />;
    case 'question':
      return <IkonPertanyaan size={size} className={className} />;
    case 'note':
      return <IkonCatatan size={size} className={className} />;
  }
}
