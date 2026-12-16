import dns from 'node:dns/promises';
import net from 'node:net';
import { GalatAplikasi } from './error.js';

function normalisasiIpv4Mapped(ip: string): string {
  const lower = ip.toLowerCase();
  if (lower.startsWith('::ffff:')) {
    return lower.slice(7);
  }
  return lower;
}

export function apakahIpMetadataCloud(ipMentah: string): boolean {
  const ip = normalisasiIpv4Mapped(ipMentah);
  return ip === '169.254.169.254';
}

export function apakahIpTerlarangPrivat(ipMentah: string): boolean {
  const ip = normalisasiIpv4Mapped(ipMentah);

  if (net.isIPv4(ip)) {
    const oktet = ip.split('.').map(Number);
    const a = oktet[0] ?? 0;
    const b = oktet[1] ?? 0;
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 0) return true; // 0.0.0.0/8
    return false;
  }

  if (net.isIPv6(ip)) {
    if (ip === '::1' || ip === '::') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // fc00::/7
    if (
      ip.startsWith('fe8') ||
      ip.startsWith('fe9') ||
      ip.startsWith('fea') ||
      ip.startsWith('feb')
    ) {
      return true; // fe80::/10 link-local
    }
    return false;
  }

  return false;
}

/**
 * Validasi anti-SSRF pada base_url layanan LLM saat disimpan maupun sebelum panggilan HTTP keluar.
 * Metadata cloud (169.254.169.254) SELALU diblokir tanpa pengecualian.
 */
export async function validasiBaseUrlLlm(
  urlMentah: string,
  allowLocalLlmUrl: boolean,
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(urlMentah.trim());
  } catch {
    throw new GalatAplikasi(400, 'VALIDASI_GAGAL', 'Alamat server tidak valid.');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new GalatAplikasi(
      400,
      'VALIDASI_GAGAL',
      'Alamat server hanya boleh memakai protokol http atau https.',
    );
  }

  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();

  if (apakahIpMetadataCloud(host)) {
    throw new GalatAplikasi(
      400,
      'SSRF_DITOLAK',
      'Alamat metadata cloud tidak diizinkan untuk alasan keamanan.',
    );
  }

  if (!allowLocalLlmUrl) {
    if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
      throw new GalatAplikasi(
        400,
        'SSRF_DITOLAK',
        'Alamat lokal atau internal tidak diizinkan oleh konfigurasi server saat ini.',
      );
    }
  }

  if (net.isIP(host)) {
    if (!allowLocalLlmUrl && apakahIpTerlarangPrivat(host)) {
      throw new GalatAplikasi(
        400,
        'SSRF_DITOLAK',
        'Alamat IP privat atau loopback tidak diizinkan.',
      );
    }
    return url;
  }

  // Resolusi DNS untuk mencegah DNS rebinding / domain menunjuk ke IP privat atau metadata cloud.
  try {
    const hasilDns = await dns.lookup(host, { all: true });
    for (const entri of hasilDns) {
      if (apakahIpMetadataCloud(entri.address)) {
        throw new GalatAplikasi(
          400,
          'SSRF_DITOLAK',
          'Domain mengarah ke alamat metadata cloud yang dilarang.',
        );
      }
      if (!allowLocalLlmUrl && apakahIpTerlarangPrivat(entri.address)) {
        throw new GalatAplikasi(
          400,
          'SSRF_DITOLAK',
          'Domain mengarah ke alamat IP privat atau lokal yang tidak diizinkan.',
        );
      }
    }
  } catch (err) {
    if (err instanceof GalatAplikasi) throw err;
    // Bila DNS tidak tersedia (mis. lingkungan terisolasi), lanjutkan validasi literal host saja.
  }

  return url;
}
