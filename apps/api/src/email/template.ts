import type { PesanEmail } from './resend.js';

/**
 * Palet netral dan tinta inline diambil dari apps/web/src/styles/tokens.css
 * agar tampilan email tetap konsisten di klien email tanpa dukungan CSS variables.
 */
const PALET_EMAIL = {
  bg: '#f7f7f5',
  surface: '#ffffff',
  border: '#e6e6e2',
  text: '#191918',
  muted: '#63635e',
  action: '#191918',
  actionContrast: '#ffffff',
  brandDot: '#af3011',
  info: '#175cd3',
} as const;

export function escapeHtml(nilai: string): string {
  return nilai
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function bungkusLayoutHtml(params: {
  judul: string;
  isiHtml: string;
  catatanKaki: string;
}): string {
  const { judul, isiHtml, catatanKaki } = params;
  return `<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(judul)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:${PALET_EMAIL.bg};color:${PALET_EMAIL.text};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;line-height:1.6;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${PALET_EMAIL.bg};padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:${PALET_EMAIL.surface};border:1px solid ${PALET_EMAIL.border};border-radius:12px;overflow:hidden;">
            <tr>
              <td style="padding:28px 28px 8px 28px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:${PALET_EMAIL.text};">
                Notula<span style="color:${PALET_EMAIL.brandDot};">.</span>
              </td>
            </tr>
            <tr>
              <td style="padding:8px 28px 28px 28px;font-size:15px;color:${PALET_EMAIL.text};">
                ${isiHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px;border-top:1px solid ${PALET_EMAIL.border};background-color:${PALET_EMAIL.bg};font-size:12px;color:${PALET_EMAIL.muted};">
                ${catatanKaki}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buatEmailVerifikasi(params: {
  to: string;
  nama: string;
  url: string;
  berlakuJam?: number;
}): PesanEmail {
  const berlakuJam = params.berlakuJam ?? 24;
  const namaAman = escapeHtml(params.nama);
  const urlAman = escapeHtml(params.url);
  const subject = 'Verifikasi alamat email Notula';

  const isiHtml = `
    <h1 style="margin:0 0 12px 0;font-size:20px;font-weight:600;color:${PALET_EMAIL.text};">Verifikasi email Anda</h1>
    <p style="margin:0 0 14px 0;">Halo ${namaAman},</p>
    <p style="margin:0 0 20px 0;">Terima kasih sudah membuat akun Notula. Klik tombol di bawah ini untuk memverifikasi alamat email Anda.</p>
    <p style="margin:0 0 22px 0;">
      <a href="${urlAman}" style="display:inline-block;padding:12px 22px;background-color:${PALET_EMAIL.action};color:${PALET_EMAIL.actionContrast};text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">Verifikasi Email</a>
    </p>
    <p style="margin:0 0 10px 0;font-size:13px;color:${PALET_EMAIL.muted};">Jika tombol tidak bisa diklik, salin tautan berikut ke peramban Anda:</p>
    <p style="margin:0 0 18px 0;font-size:12px;word-break:break-all;color:${PALET_EMAIL.info};"><a href="${urlAman}" style="color:${PALET_EMAIL.info};text-decoration:underline;">${urlAman}</a></p>
    <p style="margin:0;font-size:13px;color:${PALET_EMAIL.muted};">Tautan ini berlaku selama ${berlakuJam} jam. Jika Anda tidak merasa mendaftar di Notula, abaikan saja email ini.</p>
  `;

  const html = bungkusLayoutHtml({
    judul: subject,
    isiHtml,
    catatanKaki: 'Email ini dikirim otomatis oleh Notula untuk menjaga keamanan akun Anda.',
  });

  const text = [
    `Halo ${params.nama},`,
    '',
    'Terima kasih sudah membuat akun Notula. Buka tautan berikut untuk memverifikasi alamat email Anda:',
    params.url,
    '',
    `Tautan ini berlaku selama ${berlakuJam} jam.`,
    'Jika Anda tidak merasa mendaftar di Notula, abaikan saja email ini.',
  ].join('\n');

  return { to: params.to, subject, html, text };
}

export function buatEmailResetSandi(params: {
  to: string;
  nama: string;
  url: string;
  berlakuMenit?: number;
}): PesanEmail {
  const berlakuMenit = params.berlakuMenit ?? 60;
  const namaAman = escapeHtml(params.nama);
  const urlAman = escapeHtml(params.url);
  const subject = 'Atur ulang kata sandi Notula';

  const isiHtml = `
    <h1 style="margin:0 0 12px 0;font-size:20px;font-weight:600;color:${PALET_EMAIL.text};">Atur ulang kata sandi</h1>
    <p style="margin:0 0 14px 0;">Halo ${namaAman},</p>
    <p style="margin:0 0 20px 0;">Kami menerima permintaan untuk mengatur ulang kata sandi akun Notula Anda. Klik tombol di bawah ini untuk membuat kata sandi baru.</p>
    <p style="margin:0 0 22px 0;">
      <a href="${urlAman}" style="display:inline-block;padding:12px 22px;background-color:${PALET_EMAIL.action};color:${PALET_EMAIL.actionContrast};text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">Atur Ulang Kata Sandi</a>
    </p>
    <p style="margin:0 0 10px 0;font-size:13px;color:${PALET_EMAIL.muted};">Jika tombol tidak bisa diklik, salin tautan berikut ke peramban Anda:</p>
    <p style="margin:0 0 18px 0;font-size:12px;word-break:break-all;color:${PALET_EMAIL.info};"><a href="${urlAman}" style="color:${PALET_EMAIL.info};text-decoration:underline;">${urlAman}</a></p>
    <p style="margin:0;font-size:13px;color:${PALET_EMAIL.muted};">Tautan ini berlaku selama ${berlakuMenit} menit dan hanya dapat digunakan satu kali. Jika Anda tidak meminta pengaturan ulang kata sandi, abaikan email ini.</p>
  `;

  const html = bungkusLayoutHtml({
    judul: subject,
    isiHtml,
    catatanKaki: 'Demi keamanan akun, jangan bagikan tautan ini kepada siapa pun.',
  });

  const text = [
    `Halo ${params.nama},`,
    '',
    'Kami menerima permintaan untuk mengatur ulang kata sandi akun Notula Anda. Buka tautan berikut untuk membuat kata sandi baru:',
    params.url,
    '',
    `Tautan ini berlaku selama ${berlakuMenit} menit dan hanya dapat digunakan satu kali.`,
    'Jika Anda tidak meminta pengaturan ulang kata sandi, abaikan email ini.',
  ].join('\n');

  return { to: params.to, subject, html, text };
}

export function buatEmailKonfirmasiSandiDiubah(params: {
  to: string;
  nama: string;
  waktuTeks: string;
}): PesanEmail {
  const namaAman = escapeHtml(params.nama);
  const waktuAman = escapeHtml(params.waktuTeks);
  const subject = 'Kata sandi akun Notula Anda telah diubah';

  const isiHtml = `
    <h1 style="margin:0 0 12px 0;font-size:20px;font-weight:600;color:${PALET_EMAIL.text};">Kata sandi berhasil diubah</h1>
    <p style="margin:0 0 14px 0;">Halo ${namaAman},</p>
    <p style="margin:0 0 14px 0;">Kata sandi akun Notula Anda baru saja diubah pada <strong>${waktuAman}</strong>. Semua sesi masuk sebelumnya telah dikeluarkan secara otomatis.</p>
    <p style="margin:0;font-size:13px;color:${PALET_EMAIL.muted};">Jika perubahan ini bukan dari Anda, segera atur ulang kata sandi Anda melalui halaman masuk Notula.</p>
  `;

  const html = bungkusLayoutHtml({
    judul: subject,
    isiHtml,
    catatanKaki: 'Email ini dikirim otomatis oleh Notula. Kami tidak pernah mencantumkan kata sandi Anda di dalam email.',
  });

  const text = [
    `Halo ${params.nama},`,
    '',
    `Kata sandi akun Notula Anda baru saja diubah pada ${params.waktuTeks}. Semua sesi masuk sebelumnya telah dikeluarkan secara otomatis.`,
    '',
    'Jika perubahan ini bukan dari Anda, segera atur ulang kata sandi Anda melalui halaman masuk Notula.',
  ].join('\n');

  return { to: params.to, subject, html, text };
}
