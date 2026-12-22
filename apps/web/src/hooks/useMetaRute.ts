import { useEffect } from 'react';

interface KonfigurasiMeta {
  title: string;
  description: string;
  robots: 'index, follow' | 'noindex, nofollow';
  canonicalPath?: string;
}

const DESKRIPSI_UTAMA =
  'Ubah obrolan rapat dan rekaman suara menjadi daftar tugas, keputusan, pertanyaan, dan catatan yang terhubung langsung ke bukti kutipannya.';
const DESKRIPSI_PRIVASI =
  'Penjelasan ringkas mengenai pemrosesan data lokal, penghapusan naskah mentah otomatis, dan keamanan tautan berbagi tamu di Notula.';

function hapusSlashAkhir(nilai: string): string {
  let akhir = nilai.length;
  while (akhir > 0 && nilai[akhir - 1] === '/') {
    akhir -= 1;
  }
  return akhir === nilai.length ? nilai : nilai.slice(0, akhir);
}

function ambilSiteUrl(): string {
  const raw = hapusSlashAkhir((import.meta.env.VITE_SITE_URL as string | undefined)?.trim() ?? '');
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin + hapusSlashAkhir(parsed.pathname);
  } catch {
    return '';
  }
}

export function tentukanMetaRute(pathname: string): KonfigurasiMeta {
  const bersih = pathname !== '/' ? hapusSlashAkhir(pathname) : '/';
  if (bersih === '/') {
    return {
      title: 'Notula - Ruang Kerja Komitmen Berbasis Proyek',
      description: DESKRIPSI_UTAMA,
      robots: 'index, follow',
      canonicalPath: '/',
    };
  }
  if (bersih === '/privacy') {
    return {
      title: 'Kebijakan Privasi - Notula',
      description: DESKRIPSI_PRIVASI,
      robots: 'index, follow',
      canonicalPath: '/privacy',
    };
  }
  if (bersih === '/login') {
    return {
      title: 'Masuk - Notula',
      description: 'Masuk ke ruang kerja Notula untuk mengelola catatan dan jadwal proyekmu.',
      robots: 'noindex, nofollow',
    };
  }
  if (bersih === '/register') {
    return {
      title: 'Buat Akun - Notula',
      description: 'Daftar akun Notula untuk mulai menyusun hasil diskusi menjadi rencana kerja.',
      robots: 'noindex, nofollow',
    };
  }
  if (bersih === '/forgot-password') {
    return {
      title: 'Lupa Kata Sandi - Notula',
      description: 'Minta tautan untuk mengatur ulang kata sandi akun Notula Anda.',
      robots: 'noindex, nofollow',
    };
  }
  if (bersih === '/reset-password') {
    return {
      title: 'Atur Ulang Kata Sandi - Notula',
      description: 'Buat kata sandi baru untuk akun Notula Anda.',
      robots: 'noindex, nofollow',
    };
  }
  if (bersih === '/verify-email') {
    return {
      title: 'Verifikasi Email - Notula',
      description: 'Verifikasi alamat email akun Notula Anda.',
      robots: 'noindex, nofollow',
    };
  }
  if (bersih.startsWith('/share') || bersih.startsWith('/s/')) {
    return {
      title: 'Tautan Proyek - Notula',
      description: 'Tampilan berbagi proyek Notula untuk tamu.',
      robots: 'noindex, nofollow',
    };
  }
  return {
    title: 'Notula - Ruang Kerja Proyek',
    description: DESKRIPSI_UTAMA,
    robots: 'noindex, nofollow',
  };
}

function setelMetaTag(name: string, content: string) {
  let el = document.head.querySelector(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/**
 * Memperbarui title, meta description, meta robots, dan link canonical secara dinamis
 * saat pengguna berpindah rute di dalam aplikasi SPA Notula.
 */
export function useMetaRute(pathname: string): void {
  useEffect(() => {
    const meta = tentukanMetaRute(pathname);
    document.title = meta.title;
    setelMetaTag('description', meta.description);
    setelMetaTag('robots', meta.robots);

    const siteUrl = ambilSiteUrl();
    const existingCanonical = document.head.querySelector('link[rel="canonical"]');
    if (siteUrl && meta.canonicalPath) {
      const href = `${siteUrl}${meta.canonicalPath}`;
      if (existingCanonical) {
        existingCanonical.setAttribute('href', href);
      } else {
        const link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        link.setAttribute('href', href);
        document.head.appendChild(link);
      }
    } else if (existingCanonical && meta.robots === 'noindex, nofollow') {
      existingCanonical.remove();
    }
  }, [pathname]);
}
