import pino from 'pino';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ambilStubEmail,
  kirimEmail,
  resetStubEmail,
  samarkanEmail,
} from './resend.js';
import {
  buatEmailKonfirmasiSandiDiubah,
  buatEmailResetSandi,
  buatEmailVerifikasi,
  escapeHtml,
} from './template.js';

describe('Adapter Resend dan template email', () => {
  beforeEach(() => {
    resetStubEmail();
  });

  it('menyamarkan alamat email untuk log aman', () => {
    expect(samarkanEmail('zidan@notula.id')).toBe('zi***@notula.id');
    expect(samarkanEmail('tanpa-at')).toBe('***');
  });

  it('mengirim email sukses lewat fetch dengan header Authorization dan reply_to', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: 'em_123' }), { status: 200 }));
    const hasil = await kirimEmail(
      {
        to: 'uji@contoh.id',
        subject: 'Subjek Uji',
        html: '<p>Halo</p>',
        text: 'Halo',
      },
      {
        nodeEnv: 'production',
        resendApiKey: 're_kunci_uji_jangan_dicetak',
        emailFrom: 'Notula <noreply@contoh.id>',
        emailReplyTo: 'bantuan@contoh.id',
      },
      { fetchFn: fetchMock as typeof fetch },
    );

    expect(hasil.terkirim).toBe(true);
    expect(hasil.mode).toBe('resend');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_kunci_uji_jangan_dicetak');
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body.reply_to).toBe('bantuan@contoh.id');
  });

  it.each([400, 429, 500])('menangani respons HTTP %i secara bersih tanpa membocorkan rahasia', async (status) => {
    const logs: string[] = [];
    const logger = pino({ level: 'info' }, { write: (s) => logs.push(s) });
    const fetchMock = vi.fn(async () => new Response('detail sensitif internal', { status }));

    const hasil = await kirimEmail(
      {
        to: 'uji@contoh.id',
        subject: 'Subjek Uji',
        html: '<p>Rahasia token=abc123</p>',
        text: 'Rahasia token=abc123',
      },
      {
        nodeEnv: 'production',
        resendApiKey: 're_kunci_rahasia_999',
        emailFrom: 'Notula <noreply@contoh.id>',
      },
      { fetchFn: fetchMock as typeof fetch, logger },
    );

    expect(hasil.terkirim).toBe(false);
    expect(hasil.statusHttp).toBe(status);
    const gabunganLog = logs.join('\n');
    expect(gabunganLog).not.toContain('re_kunci_rahasia_999');
    expect(gabunganLog).not.toContain('abc123');
    expect(gabunganLog).not.toContain('detail sensitif internal');
  });

  it('menangani timeout AbortError secara aman', async () => {
    const fetchMock = vi.fn(async () => {
      const err = new Error('aborted');
      err.name = 'AbortError';
      throw err;
    });

    const hasil = await kirimEmail(
      { to: 'uji@contoh.id', subject: 'Subjek', html: '<p>x</p>', text: 'x' },
      { nodeEnv: 'production', resendApiKey: 're_uji', emailFrom: 'Notula <a@b.id>' },
      { fetchFn: fetchMock as typeof fetch },
    );

    expect(hasil.terkirim).toBe(false);
    expect(hasil.pesanGalat).toContain('batas waktu');
  });

  it('menyimpan ke stub di mode test dan mencatat log tersamar di mode development tanpa API key', async () => {
    const hasilTest = await kirimEmail(
      { to: 'uji@contoh.id', subject: 'Tes Stub', html: '<p>Hi</p>', text: 'Hi' },
      { nodeEnv: 'test', resendApiKey: '', emailFrom: '' },
    );
    expect(hasilTest).toEqual({ terkirim: true, mode: 'stub' });
    expect(ambilStubEmail()).toHaveLength(1);

    const logs: string[] = [];
    const logger = pino({ level: 'info' }, { write: (s) => logs.push(s) });
    const hasilDev = await kirimEmail(
      {
        to: 'pengguna@contoh.id',
        subject: 'Verifikasi alamat email Notula',
        html: '<a href="http://x/verify?token=TOKEN_RAHASIA">Verifikasi</a>',
        text: 'http://x/verify?token=TOKEN_RAHASIA',
      },
      { nodeEnv: 'development', resendApiKey: '', emailFrom: '' },
      { logger },
    );
    expect(hasilDev.terkirim).toBe(false);
    expect(hasilDev.mode).toBe('log');
    expect(logs.join('\n')).not.toContain('TOKEN_RAHASIA');
    expect(logs.join('\n')).toContain('pe***@contoh.id');
  });

  it('melakukan escaping HTML anti-XSS dan bebas em-dash pada ketiga template email', () => {
    expect(escapeHtml(`<script>alert("x&'y")</script>`)).toBe(
      '&lt;script&gt;alert(&quot;x&amp;&#39;y&quot;)&lt;/script&gt;',
    );

    const namaXss = '<img src=x onerror=alert(1)>';
    const e1 = buatEmailVerifikasi({
      to: 'a@contoh.id',
      nama: namaXss,
      url: 'https://notula.contoh/verify-email?token=abc',
    });
    const e2 = buatEmailResetSandi({
      to: 'a@contoh.id',
      nama: namaXss,
      url: 'https://notula.contoh/reset-password?token=xyz',
    });
    const e3 = buatEmailKonfirmasiSandiDiubah({
      to: 'a@contoh.id',
      nama: namaXss,
      waktuTeks: '22 Desember 2026 09.00 WIB',
    });

    for (const email of [e1, e2, e3]) {
      expect(email.html).not.toContain('<img src=x');
      expect(email.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
      expect(email.text.length).toBeGreaterThan(20);
      expect(email.subject).not.toContain('\u2014');
      expect(email.html).not.toContain('\u2014');
      expect(email.text).not.toContain('\u2014');
    }
  });
});
