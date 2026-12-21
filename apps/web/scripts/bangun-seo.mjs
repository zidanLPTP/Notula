/* global console, process, URL */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR_SKRIP = path.dirname(fileURLToPath(import.meta.url));
const DIR_WEB = path.resolve(DIR_SKRIP, '..');
const DIR_DIST = path.join(DIR_WEB, 'dist');
const BERKAS_STRINGS = path.join(DIR_WEB, 'src/strings/id.ts');

const JUDUL_PRIVASI = 'Kebijakan Privasi - Notula';
const DESKRIPSI_PRIVASI =
  'Penjelasan ringkas mengenai pemrosesan data lokal, penghapusan naskah mentah otomatis, dan keamanan tautan berbagi tamu di Notula.';

function normalisasiSiteUrl(raw) {
  const bersih = (raw ?? '').trim().replace(/\/+$/, '');
  if (!bersih) return '';
  try {
    const parsed = new URL(bersih);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function ekstrakDaftarFaq() {
  const sumber = fs.readFileSync(BERKAS_STRINGS, 'utf8');
  const mBlok = /faqDaftar\s*:\s*\[([\s\S]*?)\]\s*,/.exec(sumber);
  if (!mBlok) return [];
  const hasil = [];
  const reItem =
    /tanya\s*:\s*(['"])((?:\\.|(?!\1).)*)\1\s*,\s*jawab\s*:\s*(['"])((?:\\.|(?!\3).)*)\3/g;
  for (const m of mBlok[1].matchAll(reItem)) {
    const tanya = m[2].replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\n/g, ' ');
    const jawab = m[4].replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\n/g, ' ');
    hasil.push({ tanya, jawab });
  }
  return hasil;
}

function escapeHtml(teks) {
  return teks
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function bangunJsonLdUtama(siteUrl, daftarFaq) {
  const webApp = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Notula',
    description:
      'Ubah obrolan rapat dan rekaman suara menjadi daftar tugas, keputusan, pertanyaan, dan catatan yang terhubung langsung ke bukti kutipannya.',
    applicationCategory: 'ProductivityApplication',
    operatingSystem: 'Web',
    inLanguage: 'id',
    ...(siteUrl ? { url: `${siteUrl}/` } : {}),
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'IDR',
      description: 'Mode pemrosesan bawaan lokal tanpa biaya tambahan.',
    },
  };

  const faqPage =
    daftarFaq.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: daftarFaq.map((item) => ({
            '@type': 'Question',
            name: item.tanya,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.jawab,
            },
          })),
        }
      : null;

  const blok = [
    `<script type="application/ld+json" data-notula-ld="webapp">${JSON.stringify(webApp)}</script>`,
  ];
  if (faqPage) {
    blok.push(
      `<script type="application/ld+json" data-notula-ld="faq">${JSON.stringify(faqPage)}</script>`,
    );
  }
  return blok.join('\n    ');
}

function utama() {
  const indexPath = path.join(DIR_DIST, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error('dist/index.html tidak ditemukan. Jalankan vite build lebih dulu.');
  }

  const siteUrl = normalisasiSiteUrl(process.env.VITE_SITE_URL);
  const daftarFaq = ekstrakDaftarFaq();
  let htmlUtama = fs.readFileSync(indexPath, 'utf8');

  // Hapus JSON-LD / canonical / og:url lama bila ada agar idempoten
  htmlUtama = htmlUtama
    .replace(/\s*<script[^>]*data-notula-ld="[^"]*"[^>]*>[\s\S]*?<\/script>/g, '')
    .replace(/\s*<link[^>]*rel="canonical"[^>]*>/g, '')
    .replace(/\s*<meta[^>]*property="og:url"[^>]*>/g, '');

  const extraHead = [];
  if (siteUrl) {
    extraHead.push(`<link rel="canonical" href="${escapeHtml(siteUrl)}/" />`);
    extraHead.push(`<meta property="og:url" content="${escapeHtml(siteUrl)}/" />`);
    htmlUtama = htmlUtama
      .replace(
        /<meta property="og:image" content="[^"]*" \/>/,
        `<meta property="og:image" content="${escapeHtml(siteUrl)}/og-image.png" />`,
      )
      .replace(
        /<meta name="twitter:image" content="[^"]*" \/>/,
        `<meta name="twitter:image" content="${escapeHtml(siteUrl)}/og-image.png" />`,
      );
  }

  const jsonLd = bangunJsonLdUtama(siteUrl, daftarFaq);
  const sisipanUtama = [...extraHead, jsonLd].join('\n    ');
  htmlUtama = htmlUtama.replace('</head>', `    ${sisipanUtama}\n  </head>`);
  fs.writeFileSync(indexPath, htmlUtama, 'utf8');

  // Bangun dist/privacy/index.html (tanpa JSON-LD FAQPage)
  const dirPrivasi = path.join(DIR_DIST, 'privacy');
  fs.mkdirSync(dirPrivasi, { recursive: true });
  let htmlPrivasi = htmlUtama
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${JUDUL_PRIVASI}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/>/,
      `<meta name="description" content="${escapeHtml(DESKRIPSI_PRIVASI)}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[\s\S]*?"\s*\/>/,
      `<meta property="og:title" content="${JUDUL_PRIVASI}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[\s\S]*?"\s*\/>/,
      `<meta property="og:description" content="${escapeHtml(DESKRIPSI_PRIVASI)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[\s\S]*?"\s*\/>/,
      `<meta name="twitter:title" content="${JUDUL_PRIVASI}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[\s\S]*?"\s*\/>/,
      `<meta name="twitter:description" content="${escapeHtml(DESKRIPSI_PRIVASI)}" />`,
    )
    .replace(/\s*<script[^>]*data-notula-ld="faq"[^>]*>[\s\S]*?<\/script>/g, '');

  if (siteUrl) {
    htmlPrivasi = htmlPrivasi
      .replace(
        /<link rel="canonical" href="[^"]*" \/>/,
        `<link rel="canonical" href="${escapeHtml(siteUrl)}/privacy" />`,
      )
      .replace(
        /<meta property="og:url" content="[^"]*" \/>/,
        `<meta property="og:url" content="${escapeHtml(siteUrl)}/privacy" />`,
      );
  }
  fs.writeFileSync(path.join(dirPrivasi, 'index.html'), htmlPrivasi, 'utf8');

  // Robots.txt & sitemap.xml
  const robotsPath = path.join(DIR_DIST, 'robots.txt');
  if (fs.existsSync(robotsPath)) {
    let robots = fs.readFileSync(robotsPath, 'utf8').replace(/\n*Sitemap:.*$/gm, '').trimEnd();
    if (siteUrl) {
      robots += `\n\nSitemap: ${siteUrl}/sitemap.xml`;
    }
    fs.writeFileSync(robotsPath, `${robots}\n`, 'utf8');
  }

  const sitemapPath = path.join(DIR_DIST, 'sitemap.xml');
  if (siteUrl) {
    const tanggal = new Date().toISOString().slice(0, 10);
    const sitemap = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '  <url>',
      `    <loc>${escapeHtml(siteUrl)}/</loc>`,
      `    <lastmod>${tanggal}</lastmod>`,
      '  </url>',
      '  <url>',
      `    <loc>${escapeHtml(siteUrl)}/privacy</loc>`,
      `    <lastmod>${tanggal}</lastmod>`,
      '  </url>',
      '</urlset>',
      '',
    ].join('\n');
    fs.writeFileSync(sitemapPath, sitemap, 'utf8');
  } else if (fs.existsSync(sitemapPath)) {
    fs.unlinkSync(sitemapPath);
  }

  console.log(
    `[seo] Selesai. siteUrl=${siteUrl || '(kosong)'}, faq=${daftarFaq.length}, privacy=/privacy/index.html`,
  );
}

utama();
