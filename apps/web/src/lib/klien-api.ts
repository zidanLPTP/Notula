export class GalatApi extends Error {
  readonly status: number;
  readonly kode: string;

  constructor(status: number, kode: string, pesan: string) {
    super(pesan);
    this.status = status;
    this.kode = kode;
  }
}

let cacheTokenCsrf: string | null = null;

async function ambilTokenCsrf(): Promise<string> {
  if (cacheTokenCsrf) return cacheTokenCsrf;
  const respon = await fetch('/api/v1/csrf-token', {
    method: 'GET',
    credentials: 'include',
  });
  if (!respon.ok) {
    throw new GalatApi(respon.status, 'CSRF_GAGAL', 'Gagal menyiapkan pengaman sesi.');
  }
  const data = (await respon.json()) as { csrfToken: string };
  cacheTokenCsrf = data.csrfToken;
  return data.csrfToken;
}

export function resetCacheCsrf() {
  cacheTokenCsrf = null;
}

const METODE_MUTASI = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

export async function panggilApi<T>(
  path: string,
  opsi: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const metode = (opsi.method ?? 'GET').toUpperCase();
  const headers: Record<string, string> = {};

  if (opsi.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const bebasCsrf = path === '/api/v1/auth/login' || path === '/api/v1/auth/register';
  if (METODE_MUTASI.has(metode) && !bebasCsrf) {
    headers['X-CSRF-Token'] = await ambilTokenCsrf();
  }

  const jalankanFetch = () =>
    fetch(path, {
      method: metode,
      credentials: 'include',
      headers,
      ...(opsi.signal ? { signal: opsi.signal } : {}),
      ...(opsi.body !== undefined ? { body: JSON.stringify(opsi.body) } : {}),
    });

  let respon = await jalankanFetch();

  // Ulangi sekali jika token CSRF sisi klien kedaluwarsa.
  if (respon.status === 403 && METODE_MUTASI.has(metode) && !bebasCsrf) {
    cacheTokenCsrf = null;
    headers['X-CSRF-Token'] = await ambilTokenCsrf();
    respon = await jalankanFetch();
  }

  if (respon.status === 204) {
    return undefined as T;
  }

  const teks = await respon.text();
  const payload = teks ? (JSON.parse(teks) as Record<string, unknown>) : {};

  if (!respon.ok) {
    const errObj = payload.error as { code?: string; message?: string } | undefined;
    throw new GalatApi(
      respon.status,
      errObj?.code ?? 'GALAT_API',
      errObj?.message ?? 'Permintaan tidak dapat diproses.',
    );
  }

  return payload as T;
}
