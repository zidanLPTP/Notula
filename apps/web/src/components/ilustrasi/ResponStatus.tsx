import type { ReactNode } from 'react';
import { TEKS_UI } from '../../strings/id.js';
import '../../styles/respon-status.css';
import { Adegan409, Adegan429, AdeganKosongCari, AdeganOffline } from './AdeganBatch1.js';
import { Adegan400, Adegan401, Adegan403, Adegan413 } from './AdeganBatch2.js';
import { Adegan500, Adegan502, Adegan503, Adegan504 } from './AdeganBatch3.js';
import {
  Adegan404,
  Adegan422,
  AdeganKosongProyek,
  AdeganKosongTugas,
  AdeganSelesaiKoreksi,
  AdeganSumberTerhapus,
} from './AdeganBatch4.js';

export type KodeResponStatus = keyof typeof TEKS_UI.responStatus;

interface PropsResponStatus {
  status: KodeResponStatus;
  judul?: string;
  deskripsi?: string;
  tampilkanKode?: boolean;
  ukuran?: 'ringkas' | 'penuh';
  tagJudul?: 'h1' | 'h2';
  className?: string;
  children?: ReactNode;
}

function AdeganKucing({ status }: { status: KodeResponStatus }) {
  switch (status) {
    case '400':
      return <Adegan400 />;
    case '401':
      return <Adegan401 />;
    case '403':
      return <Adegan403 />;
    case '404':
      return <Adegan404 />;
    case '409':
      return <Adegan409 />;
    case '413':
      return <Adegan413 />;
    case '422':
      return <Adegan422 />;
    case '429':
      return <Adegan429 />;
    case '500':
      return <Adegan500 />;
    case '502':
      return <Adegan502 />;
    case '503':
      return <Adegan503 />;
    case '504':
      return <Adegan504 />;
    case 'offline':
      return <AdeganOffline />;
    case 'kosong_proyek':
      return <AdeganKosongProyek />;
    case 'kosong_tugas':
      return <AdeganKosongTugas />;
    case 'selesai_koreksi':
      return <AdeganSelesaiKoreksi />;
    case 'kosong_cari':
      return <AdeganKosongCari />;
    case 'sumber_terhapus':
      return <AdeganSumberTerhapus />;
  }
}

export function ResponStatus({
  status,
  judul,
  deskripsi,
  tampilkanKode = true,
  ukuran = 'penuh',
  tagJudul = 'h2',
  className = '',
  children,
}: PropsResponStatus) {
  const teks = TEKS_UI.responStatus[status];
  const tampilkanLencana = tampilkanKode && Boolean(teks.kode);
  const TagJudul = tagJudul;

  return (
    <div
      className={
        ukuran === 'ringkas'
          ? `mx-auto flex w-full min-w-0 max-w-md flex-col items-center px-4 py-5 text-center ${className}`
          : `respon-status-panggung mx-auto flex w-full min-w-0 max-w-lg flex-col items-center rounded-2xl p-5 text-center sm:p-6 ${className}`
      }
      data-status-respon={status}
    >
      <div className="respon-status-wadah-svg">
        <AdeganKucing status={status} />
      </div>

      {tampilkanLencana && (
        <span className="respon-status-lencana-kode mt-2 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium">
          {teks.kode}
        </span>
      )}

      <TagJudul className="mt-2.5 text-lg font-semibold text-[var(--text)] sm:text-xl">
        {judul ?? teks.judul}
      </TagJudul>
      <p className="mt-1 max-w-[44ch] text-sm leading-relaxed text-[var(--text-muted)]">
        {deskripsi ?? teks.isi}
      </p>

      {children && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">{children}</div>
      )}
    </div>
  );
}
