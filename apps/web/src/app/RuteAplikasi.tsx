import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { SkeletonLayar } from '../components/SkeletonLayar.js';
import { HalamanDaftar } from '../features/auth/HalamanDaftar.js';
import { HalamanLupaSandi } from '../features/auth/HalamanLupaSandi.js';
import { HalamanMasuk } from '../features/auth/HalamanMasuk.js';
import { HalamanResetSandi } from '../features/auth/HalamanResetSandi.js';
import { HalamanVerifikasiEmail } from '../features/auth/HalamanVerifikasiEmail.js';
import { LayoutAuth } from '../features/auth/LayoutAuth.js';
import { HalamanPrivasi } from '../features/publik/HalamanPrivasi.js';
import { HalamanTidakDitemukan } from '../features/publik/HalamanTidakDitemukan.js';
import { HalamanUtama } from '../features/publik/HalamanUtama.js';
import { useMetaRute } from '../hooks/useMetaRute.js';
import { useSesi } from '../hooks/useSesi.js';
import { TEKS_UI } from '../strings/id.js';

const HalamanAnggotaProyek = lazy(() =>
  import('../features/proyek/HalamanAnggotaProyek.js').then((m) => ({
    default: m.HalamanAnggotaProyek,
  })),
);
const HalamanTamuBerbagi = lazy(() =>
  import('../features/berbagi/HalamanTamuBerbagi.js').then((m) => ({
    default: m.HalamanTamuBerbagi,
  })),
);
const HalamanBeranda = lazy(() =>
  import('../features/beranda/HalamanBeranda.js').then((m) => ({ default: m.HalamanBeranda })),
);
const HalamanKalenderUniversal = lazy(() =>
  import('../features/kalender/HalamanKalenderUniversal.js').then((m) => ({
    default: m.HalamanKalenderUniversal,
  })),
);
const HalamanMejaKoreksi = lazy(() =>
  import('../features/koreksi/HalamanMejaKoreksi.js').then((m) => ({
    default: m.HalamanMejaKoreksi,
  })),
);
const HalamanBuatProyek = lazy(() =>
  import('../features/onboarding/HalamanBuatProyek.js').then((m) => ({
    default: m.HalamanBuatProyek,
  })),
);
const HalamanDaftarItem = lazy(() =>
  import('../features/papan/HalamanDaftarItem.js').then((m) => ({
    default: m.HalamanDaftarItem,
  })),
);
const HalamanPapanTugas = lazy(() =>
  import('../features/papan/HalamanPapanTugas.js').then((m) => ({
    default: m.HalamanPapanTugas,
  })),
);
const HalamanPemeriksaanLanjutan = lazy(() =>
  import('../features/pengaturan/HalamanPemeriksaanLanjutan.js').then((m) => ({
    default: m.HalamanPemeriksaanLanjutan,
  })),
);
const HalamanPengaturan = lazy(() =>
  import('../features/pengaturan/HalamanPengaturan.js').then((m) => ({
    default: m.HalamanPengaturan,
  })),
);
const HalamanPrivasiAkun = lazy(() =>
  import('../features/pengaturan/HalamanPrivasiAkun.js').then((m) => ({
    default: m.HalamanPrivasiAkun,
  })),
);
const HalamanKalenderProyek = lazy(() =>
  import('../features/proyek/HalamanKalenderProyek.js').then((m) => ({
    default: m.HalamanKalenderProyek,
  })),
);
const HalamanPengaturanProyek = lazy(() =>
  import('../features/proyek/HalamanKalenderProyek.js').then((m) => ({
    default: m.HalamanPengaturanProyek,
  })),
);
const HalamanRuangProyek = lazy(() =>
  import('../features/proyek/HalamanRuangProyek.js').then((m) => ({
    default: m.HalamanRuangProyek,
  })),
);
const HalamanDokumenProyek = lazy(() =>
  import('../features/dokumen/HalamanDokumenProyek.js').then((m) => ({
    default: m.HalamanDokumenProyek,
  })),
);
const HalamanTanyaProyek = lazy(() =>
  import('../features/proyek/HalamanTanyaProyek.js').then((m) => ({
    default: m.HalamanTanyaProyek,
  })),
);
const HalamanDetailSumber = lazy(() =>
  import('../features/sumber/HalamanDetailSumber.js').then((m) => ({
    default: m.HalamanDetailSumber,
  })),
);
const HalamanTambahSumber = lazy(() =>
  import('../features/sumber/HalamanTambahSumber.js').then((m) => ({
    default: m.HalamanTambahSumber,
  })),
);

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
  const lokasi = useLocation();
  useMetaRute(lokasi.pathname);

  return (
    <>
      <IndikatorOffline />
      <Suspense fallback={<SkeletonLayar />}>
        <Routes>
        <Route path="/" element={<HalamanUtama />} />
        <Route element={<LayoutAuth />}>
          <Route path="/login" element={<HalamanMasuk />} />
          <Route path="/register" element={<HalamanDaftar />} />
          <Route path="/forgot-password" element={<HalamanLupaSandi />} />
          <Route path="/reset-password" element={<HalamanResetSandi />} />
          <Route path="/verify-email" element={<HalamanVerifikasiEmail />} />
        </Route>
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
              <HalamanKalenderProyek />
            </RuteTerlindungi>
          }
        />
        <Route
          path="/projects/:id/documents"
          element={
            <RuteTerlindungi>
              <HalamanDokumenProyek />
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
          path="/projects/:id/members"
          element={
            <RuteTerlindungi>
              <HalamanAnggotaProyek />
            </RuteTerlindungi>
          }
        />
        <Route path="/settings" element={<Navigate to="/settings/general" replace />} />
        <Route
          path="/settings/general"
          element={
            <RuteTerlindungi>
              <HalamanPengaturan />
            </RuteTerlindungi>
          }
        />
        <Route path="/settings/people" element={<Navigate to="/settings/general" replace />} />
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
      </Suspense>
    </>
  );
}
