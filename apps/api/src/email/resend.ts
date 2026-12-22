import type { Logger } from 'pino';

export interface PesanEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface HasilKirimEmail {
  terkirim: boolean;
  mode: 'resend' | 'stub' | 'log' | 'dilewati';
  statusHttp?: number;
  pesanGalat?: string;
}

export interface KonfigurasiEmail {
  nodeEnv: 'development' | 'test' | 'production';
  resendApiKey: string;
  emailFrom: string;
  emailReplyTo?: string;
  timeoutMs?: number;
}

export type FungsiFetchEmail = typeof fetch;

const ENDPOINT_RESEND = 'https://api.resend.com/emails';
const TIMEOUT_DEFAULT_MS = 10_000;

const stubEmailMemori: PesanEmail[] = [];

export function ambilStubEmail(): PesanEmail[] {
  return [...stubEmailMemori];
}

export function resetStubEmail(): void {
  stubEmailMemori.length = 0;
}

export function samarkanEmail(email: string): string {
  const [lokal, domain] = email.split('@');
  if (!lokal || !domain) return '***';
  const awal = lokal.slice(0, 2);
  return `${awal}***@${domain}`;
}

export function apakahEmailTerkonfigurasi(cfg: Pick<KonfigurasiEmail, 'resendApiKey' | 'emailFrom'>): boolean {
  return Boolean(cfg.resendApiKey.trim() && cfg.emailFrom.trim());
}

/**
 * Mengirim email transaksional melalui Resend REST API dengan timeout aman.
 * Tidak pernah mencetak kredensial, URL token, atau isi token mentah ke log.
 */
export async function kirimEmail(
  pesan: PesanEmail,
  cfg: KonfigurasiEmail,
  opsi: {
    fetchFn?: FungsiFetchEmail;
    logger?: Logger;
  } = {},
): Promise<HasilKirimEmail> {
  const { fetchFn = fetch, logger } = opsi;
  const apiKey = cfg.resendApiKey.trim();
  const from = cfg.emailFrom.trim();
  const replyTo = cfg.emailReplyTo?.trim() ?? '';

  if (!apiKey || !from) {
    if (cfg.nodeEnv === 'test') {
      stubEmailMemori.push(pesan);
      return { terkirim: true, mode: 'stub' };
    }
    if (cfg.nodeEnv === 'development') {
      logger?.info(
        {
          event: 'email_dev_dilewati',
          penerima: samarkanEmail(pesan.to),
          subjek: pesan.subject,
        },
        'Email tidak dikirim karena RESEND_API_KEY atau EMAIL_FROM belum diisi.',
      );
      return { terkirim: false, mode: 'log', pesanGalat: 'Konfigurasi email belum lengkap.' };
    }
    logger?.warn(
      {
        event: 'email_prod_belum_dikonfigurasi',
        penerima: samarkanEmail(pesan.to),
        subjek: pesan.subject,
      },
      'Pengiriman email dilewati karena konfigurasi Resend belum lengkap di produksi.',
    );
    return { terkirim: false, mode: 'dilewati', pesanGalat: 'Konfigurasi email belum lengkap.' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs ?? TIMEOUT_DEFAULT_MS);

  try {
    const payload: Record<string, unknown> = {
      from,
      to: [pesan.to],
      subject: pesan.subject,
      html: pesan.html,
      text: pesan.text,
    };
    if (replyTo) {
      payload.reply_to = replyTo;
    }

    const res = await fetchFn(ENDPOINT_RESEND, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      logger?.warn(
        {
          event: 'email_resend_gagal',
          statusHttp: res.status,
          penerima: samarkanEmail(pesan.to),
          subjek: pesan.subject,
        },
        'Resend menolak permintaan pengiriman email.',
      );
      return {
        terkirim: false,
        mode: 'resend',
        statusHttp: res.status,
        pesanGalat:
          res.status === 429
            ? 'Batas pengiriman email sementara tercapai.'
            : 'Layanan email menolak permintaan.',
      };
    }

    return { terkirim: true, mode: 'resend', statusHttp: res.status };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    logger?.warn(
      {
        event: isAbort ? 'email_resend_timeout' : 'email_resend_galat_jaringan',
        penerima: samarkanEmail(pesan.to),
        subjek: pesan.subject,
      },
      isAbort ? 'Permintaan ke layanan email melebihi batas waktu.' : 'Gagal terhubung ke layanan email.',
    );
    return {
      terkirim: false,
      mode: 'resend',
      pesanGalat: isAbort
        ? 'Pengiriman email melebihi batas waktu.'
        : 'Gagal terhubung ke layanan email.',
    };
  } finally {
    clearTimeout(timer);
  }
}
