import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { HalamanDaftar } from '../features/auth/HalamanDaftar.js';
import { HalamanMasuk } from '../features/auth/HalamanMasuk.js';
import { HalamanTamuBerbagi } from '../features/beragi/HalamanTamuBerbagi.js';
import { HalamanBeranda } from '../features/beranda/HalamanBeranda.js';
import { HalamanKalenderUniversal } from '../features/kalender/HalamanKalenderUniversal.js';
import { HalamanMejaKoreksi } from '../features/koreksi/HalamanMejaKoreksi.js';
import { HalamanBuatProyek } from '../features/onboarding/HalamanBuatProyek.js';
import { HalamanDaftarItem } from '../features/papan/HalamanDaftarItem.js';
import { HalamanPapanTugas } from '../features/papan/HalamanPapanTugas.js';
import { HalamanPemeriksaanLanjutan } from '../features/pengaturan/HalamanPemeriksaanLanjutan.js';
import { HalamanPengaturan } from '../features/pengaturan/HalamanPengaturan.js';
import { HalamanPrivasiAkun } from '../features/pengaturan/HalamanPrivasiAkun.js';
import {
  HalamanKalenderProyekPlaceholder,
  HalamanPengaturanProyek,
} from '../features/proyek/HalamanPlaceholderProyek.js';
import { HalamanRuangProyek } from '../features/proyek/HalamanRuangProyek.js';
import { HalamanTanyaProyek } from '../features/proyek/HalamanTanyaProyek.js';
import { HalamanDetailSumber } from '../features/sumber/HalamanDetailSumber.js';
import { HalamanTambahSumber } from '../features/sumber/HalamanTambahSumber.js';
import { HalamanPrivasi } from '../features/publik/HalamanPrivasi.js';
import { HalamanTidakDitemukan } from '../features/publik/HalamanTidakDitemukan.js';
import { HalamanUtama } from '../features/publik/HalamanUtama.js';
import { useSesi } from '../hooks/useSesi.js';
import { TEKS_UI } from '../strings/id.js';

function RuteTerlindungi({ children }: { children: ReactNode }) {
  const { data: profil, isLoading } = useSesi();
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-sm text-[var(--text-muted)]">
        {TEKS_UI.sedangMemuat}
      </div>
    );
  }
  if (!profil) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function IndikatorOffline() {
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const tanganiOffline = () => setOffline(true);
    const tanganiOnline = () => setOffline(false);
    window.addEventListener('offline', tanganiOffline);
    window.addEventListener('online', tanganiOnline);
    return () => {
      window.removeEventListener('offline', tanganiOffline);
      window.removeEventListener('online', tanganiOnline);
    };
  }, []);

  if (!offline) return null;
  return (
    <div
      role="status"
      className="border-b border-[var(--warning)] bg-[var(--warning-soft)] px-4 py-2 text-center text-xs font-medium text-[var(--warning)]"
    >
      {TEKS_UI.offlineBanner}
    </div>
  );
}

export function RuteAplikasi() {
  return (
    <>
      <IndikatorOffline />
      <Routes>
        <Route path="/" element={<HalamanUtama />} />
        <Route path="/login" element={<HalamanMasuk />} />
        <Route path="/register" element={<HalamanDaftar />} />
        <Route path="/privacy" element={<HalamanPrivasi />} />
        <Route path="/s/:token" element={<HalamanTamuBerbagi />} />

        <Route
          path="/dashboard"
          element={
            <RuteTerlindungi>
              <HalamanBeranda />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/calendar"
          element={
            <RuteTerlindungi>
              <HalamanKalenderUniversal />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/projects/new"
          element={
            <RuteTerlindungi>
              <HalamanBuatProyek />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/projects/:id"
          element={
            <RuteTerlindungi>
              <HalamanRuangProyek />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/projects/:id/sources/new"
          element={
            <RuteTerlindungi>
              <HalamanTambahSumber />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/projects/:id/sources/:sourceId"
          element={
            <RuteTerlindungi>
              <HalamanDetailSumber />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/projects/:id/review"
          element={
            <RuteTerlindungi>
              <HalamanMejaKoreksi />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/projects/:id/review/:sourceId"
          element={
            <RuteTerlindungi>
              <HalamanMejaKoreksi />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/projects/:id/board"
          element={
            <RuteTerlindungi>
              <HalamanPapanTugas />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/projects/:id/list"
          element={
            <RuteTerlindungi>
              <HalamanDaftarItem />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/projects/:id/calendar"
          element={
            <RuteTerlindungi>
              <HalamanKalenderProyekPlaceholder />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/projects/:id/ask"
          element={
            <RuteTerlindungi>
              <HalamanTanyaProyek />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/projects/:id/settings"
          element={
            <RuteTerlindungi>
              <HalamanPengaturanProyek />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/settings/general"
          element={
            <RuteTerlindungi>
              <HalamanPengaturan />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/settings/people"
          element={
            <RuteTerlindungi>
              <HalamanPengaturan />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/settings/processing"
          element={
            <RuteTerlindungi>
              <HalamanPemeriksaanLanjutan />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/settings/usage"
          element={
            <RuteTerlindungi>
              <HalamanPemeriksaanLanjutan />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/settings/privacy"
          element={
            <RuteTerlindungi>
              <HalamanPrivasiAkun />
            </RuteTerlindungi>
          }
        />

        <Route path="*" element={<HalamanTidakDitemukan />} />
      </Routes>
    </>
  );
}
