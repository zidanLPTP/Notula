import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buatAplikasi } from './app.js';
import {
  LocalDocumentParserAdapter,
  perkayaChunkGambarDenganVlm,
} from './modul/dokumen/parser-adapter.js';
import {
  bacaDimensiGambar,
  deteksiMagicBytes,
  pastikanJalurAman,
  sanitasiNamaBerkas,
} from './modul/dokumen/validasi-file.js';
import { jalankanEkstraksiLlmUtama } from './llm/utama.js';
import { BudgetLlmRepository } from './llm/budget.js';
import { PengaturanRepository } from './modul/pengaturan/pengaturan.repository.js';
import { siapkanDbUji, type KonteksDbUji } from './test-db.helper.js';

// PNG 1x1 transparan valid
const PNG_1X1_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function buatPdfSintetis(teks: string): Buffer {
  const aman = teks.replaceAll('\\', String.raw`\\`).replaceAll('(', String.raw`\(`).replaceAll(')', String.raw`\)`);
  const streamBody = aman ? `BT /F1 12 Tf 40 720 Td (${aman}) Tj ET` : '';
  const objek = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(streamBody, 'ascii')} >> stream\n${streamBody}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let out = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objek) {
    offsets.push(Buffer.byteLength(out, 'ascii'));
    out += `${obj}\n`;
  }
  const xrefPos = Buffer.byteLength(out, 'ascii');
  out += `xref\n0 ${objek.length + 1}\n`;
  out += '0000000000 65535 f \n';
  for (let i = 1; i <= objek.length; i += 1) {
    out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  out += `trailer << /Size ${objek.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(out, 'ascii');
}

describe('Validasi berkas dokumen pendukung (magic bytes, dimensi, path traversal)', () => {
  it('menyanitasi nama berkas berbahaya dan menolak path traversal', () => {
    expect(sanitasiNamaBerkas('../../etc/passwd')).toBe('passwd');
    expect(sanitasiNamaBerkas('..\\..\\rahasia file (1).pdf')).toBe('rahasia_file_1_.pdf');
    expect(() => pastikanJalurAman('/tmp/notula-doc', '../bocor.txt')).not.toThrow();
    const jalur = pastikanJalurAman('/tmp/notula-doc', '../../bocor.txt');
    expect(path.basename(jalur)).toBe('bocor.txt');
  });

  it('memvalidasi magic bytes PDF/PNG/TXT secara ketat', () => {
    expect(deteksiMagicBytes(Buffer.from('%PDF-1.4\n'), 'application/pdf')).toBe(true);
    expect(deteksiMagicBytes(Buffer.from('bukan pdf'), 'application/pdf')).toBe(false);
    expect(deteksiMagicBytes(Buffer.from(PNG_1X1_BASE64, 'base64'), 'image/png')).toBe(true);
    expect(deteksiMagicBytes(Buffer.from('fake png'), 'image/png')).toBe(false);
    expect(deteksiMagicBytes(Buffer.from('kolom1,kolom2\na,b\n'), 'text/csv')).toBe(true);
    expect(deteksiMagicBytes(Buffer.from([0x41, 0x00, 0x42]), 'text/plain')).toBe(false);
  });

  it('membaca dimensi PNG secara deterministik', () => {
    const dim = bacaDimensiGambar(Buffer.from(PNG_1X1_BASE64, 'base64'), 'image/png');
    expect(dim).toEqual({ width: 1, height: 1 });
  });

  it('parser unpdf mengekstrak teks PDF sintetis dan menandai halaman kosong sebagai needs_vlm', async () => {
    const parser = new LocalDocumentParserAdapter();

    const pdfTeks = buatPdfSintetis(
      'Jadwal Rapat Capstone: pengiriman proposal final tanggal 30 Desember 2026 di ruang 301.',
    );
    const hasilTeks = await parser.parse({
      buffer: pdfTeks,
      filename: 'jadwal-capstone.pdf',
      mimeType: 'application/pdf',
      maxPdfPages: 10,
    });
    expect(hasilTeks.pageCount).toBe(1);
    expect(hasilTeks.extractionStatus).toBe('completed');
    expect(hasilTeks.chunks[0]?.contentText).toContain('proposal final');

    const pdfKosong = buatPdfSintetis('');
    const hasilKosong = await parser.parse({
      buffer: pdfKosong,
      filename: 'scan-kosong.pdf',
      mimeType: 'application/pdf',
      maxPdfPages: 10,
    });
    expect(hasilKosong.pageCount).toBe(1);
    expect(hasilKosong.extractionStatus).toBe('partial_no_vlm');
    expect(hasilKosong.chunks[0]?.visualSummaryStatus).toBe('needs_vlm');
  });
});

describe('API Dokumen Pendukung Multimodal, migrasi 23 tabel, dan Tanya Proyek', () => {
  let ctxDb: KonteksDbUji;
  let tempDir: string;
  let app: ReturnType<typeof buatAplikasi>['app'];

  beforeAll(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'notula-dokumen-uji-'));
    ctxDb = await siapkanDbUji({
      PORT: '3994',
      SESSION_SECRET: 'rahasia-uji-supertest-notula-minimal-32-karakter',
      LOG_LEVEL: 'silent',
      API_DOCS_ENABLED: 'false',
      ALLOW_LOCAL_LLM_URL: 'false',
      DOCUMENTS_STORAGE_DIR: tempDir,
      UPLOAD_MAX_DOC_MB: '2',
      UPLOAD_MAX_PDF_PAGES: '10',
    });
    app = buatAplikasi(ctxDb.koneksiDb, ctxDb.env).app;
  });

  afterAll(async () => {
    await ctxDb?.bersihkan();
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('migrasi membentuk tepat 23 tabel aplikasi pada schema uji', async () => {
    const hasil = await ctxDb.koneksiDb.pool.query<{ total: string }>(
      `SELECT count(*)::text AS total FROM information_schema.tables WHERE table_schema = $1 AND table_type = 'BASE TABLE' AND table_name <> '__drizzle_migrations'`,
      [ctxDb.koneksiDb.schema],
    );
    expect(Number(hasil.rows[0]?.total)).toBe(23);
  });

  it('unggah CSV/MD/PNG, tolak spoofed MIME & duplikat, integrasi Tanya Proyek, isolasi IDOR, dan hapus berkas', async () => {
    const agen1 = request.agent(app);
    const agen2 = request.agent(app);

    await agen1.post('/api/v1/auth/register').send({
      name: 'Pemilik Satu',
      email: 'dok-owner1@contoh.id',
      password: 'PasswordKuat123!',
    });
    await agen2.post('/api/v1/auth/register').send({
      name: 'Pemilik Dua',
      email: 'dok-owner2@contoh.id',
      password: 'PasswordKuat123!',
    });

    const csrf1 = (await agen1.get('/api/v1/csrf-token')).body.csrfToken as string;
    const proyekRes = await agen1
      .post('/api/v1/projects')
      .set('x-csrf-token', csrf1)
      .send({ name: 'Proyek TOR', focus_summary: 'Uji dokumen pendukung multimodal.' });
    expect(proyekRes.status).toBe(201);
    const projectId = proyekRes.body.project.id as string;

    // 1. Tolak spoofed MIME (bukan PDF asli).
    const spoofRes = await agen1
      .post(`/api/v1/projects/${projectId}/documents`)
      .set('x-csrf-token', csrf1)
      .send({
        filename: 'palsu.pdf',
        mime_type: 'application/pdf',
        data_base64: Buffer.from('ini bukan file pdf').toString('base64'),
      });
    expect(spoofRes.status).toBe(400);

    // 2. Unggah CSV tabel -> element_type table, status completed.
    const csvIsi = 'Komponen,Anggaran,PIC\nHosting VPS,250000,Rina\nDomain ID,150000,Dito\n';
    const csvRes = await agen1
      .post(`/api/v1/projects/${projectId}/documents`)
      .set('x-csrf-token', csrf1)
      .send({
        filename: 'anggaran-proyek.csv',
        mime_type: 'text/csv',
        data_base64: Buffer.from(csvIsi, 'utf8').toString('base64'),
        keep_raw_file: true,
      });
    expect(csvRes.status).toBe(201);
    expect(csvRes.body.document.extraction_status).toBe('completed');
    expect(csvRes.body.chunks[0]?.element_type).toBe('table');
    const csvDocId = csvRes.body.document.id as string;

    // 3. Tolak unggahan duplikat berdasarkan content_hash per proyek.
    const dupRes = await agen1
      .post(`/api/v1/projects/${projectId}/documents`)
      .set('x-csrf-token', csrf1)
      .send({
        filename: 'salinan.csv',
        mime_type: 'text/csv',
        data_base64: Buffer.from(csvIsi, 'utf8').toString('base64'),
      });
    expect(dupRes.status).toBe(409);

    // 4. Unggah PNG tanpa VLM aktif -> jujur partial_no_vlm & needs_vlm.
    const pngRes = await agen1
      .post(`/api/v1/projects/${projectId}/documents`)
      .set('x-csrf-token', csrf1)
      .send({
        filename: 'grafik-kpi.png',
        mime_type: 'image/png',
        data_base64: PNG_1X1_BASE64,
        keep_raw_file: true,
      });
    expect(pngRes.status).toBe(201);
    expect(pngRes.body.document.extraction_status).toBe('partial_no_vlm');
    expect(pngRes.body.chunks[0]?.visual_summary_status).toBe('needs_vlm');

    // 5. Tanya Proyek mengembalikan document_citations dari indeks tsvector GIN.
    const tanyaRes = await agen1
      .post(`/api/v1/projects/${projectId}/ask`)
      .set('x-csrf-token', csrf1)
      .send({ question: 'Berapa anggaran hosting VPS?', max_sources: 6 });
    expect(tanyaRes.status).toBe(200);
    expect(tanyaRes.body.document_citations.length).toBeGreaterThan(0);
    expect(tanyaRes.body.document_citations[0]?.filename).toBe('anggaran-proyek.csv');
    expect(tanyaRes.body.document_citations[0]?.element_type).toBe('table');

    // 6. Isolasi anti-IDOR: pemilik lain tidak boleh membaca atau menghapus dokumen proyek ini.
    const idorGet = await agen2.get(`/api/v1/projects/${projectId}/documents`);
    expect(idorGet.status).toBe(404);

    // 7. Reprocess dan hapus dokumen + berkas fisik.
    const reproRes = await agen1
      .post(`/api/v1/projects/${projectId}/documents/${csvDocId}/reprocess`)
      .set('x-csrf-token', csrf1);
    expect(reproRes.status).toBe(200);

    const filesBefore = await fs.readdir(tempDir);
    expect(filesBefore.some((f) => f.startsWith(csvDocId))).toBe(true);

    const delRes = await agen1
      .delete(`/api/v1/projects/${projectId}/documents/${csvDocId}`)
      .set('x-csrf-token', csrf1);
    expect(delRes.status).toBe(204);

    const filesAfter = await fs.readdir(tempDir);
    expect(filesAfter.some((f) => f.startsWith(csvDocId))).toBe(false);
  });

  it('perkayaChunkGambarDenganVlm fallback aman ke partial_no_vlm saat upstream 429', async () => {
    const pengaturanRepo = new PengaturanRepository(ctxDb.koneksiDb.db);
    const budgetRepo = new BudgetLlmRepository(ctxDb.koneksiDb.db);
    const parser = new LocalDocumentParserAdapter();
    const pngBuffer = Buffer.from(PNG_1X1_BASE64, 'base64');

    const agen = request.agent(app);
    await agen.post('/api/v1/auth/register').send({
      name: 'Pengguna VLM',
      email: 'vlm-fallback@contoh.id',
      password: 'PasswordKuat123!',
    });
    const csrf = (await agen.get('/api/v1/csrf-token')).body.csrfToken as string;
    const me = await agen.get('/api/v1/me');
    const workspaceId = me.body.workspace.id as string;

    await agen
      .put('/api/v1/settings/processing')
      .set('x-csrf-token', csrf)
      .send({
        mode: 'cloud',
        extraction_strategy: 'llm_first',
        base_url: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        api_key: 'sk-uji-vlm-fallback-key-123456',
        monthly_budget_usd: 5,
        redact_pii: true,
      });

    const hasilAwal = await parser.parse({
      buffer: pngBuffer,
      filename: 'grafik.png',
      mimeType: 'image/png',
      maxPdfPages: 10,
    });

    const hasilFallback = await perkayaChunkGambarDenganVlm({
      hasil: hasilAwal,
      buffer: pngBuffer,
      mimeType: 'image/png',
      workspaceId,
      pengaturanRepo,
      budgetRepo,
      encryptionKey: ctxDb.env.ENCRYPTION_KEY,
      allowLocalLlmUrl: false,
      fetchFn: async () => new Response('rate limit', { status: 429 }),
    });

    expect(hasilFallback.extractionStatus).toBe('partial_no_vlm');
    expect(hasilFallback.chunks[0]?.visualSummaryStatus).toBe('needs_vlm');

    // Uji unit konteksDokumen benar-benar dikirim ke payload LLM utama.
    let bodyTerkirim = '';
    const hasilLlm = await jalankanEkstraksiLlmUtama({
      db: ctxDb.koneksiDb.db,
      workspaceId,
      encryptionKey: ctxDb.env.ENCRYPTION_KEY,
      allowLocalLlmUrl: false,
      segmenList: [
        {
          idx: 1,
          speaker_label: 'Rina',
          ts: '2026-12-23T03:00:00.000Z',
          start_ms: null,
          end_ms: null,
          is_phone_label: false,
          offset_start: 0,
          offset_end: 50,
          text: 'Tolong cek batas anggaran hosting di dokumen TOR.',
        },
      ],
      people: [],
      tz: 'Asia/Jakarta',
      anchorIso: '2026-12-23T03:00:00.000Z',
      konteksDokumen: '[Dokumen: tor.pdf | Hal. 2] Anggaran hosting VPS maksimal Rp 250.000 per bulan.',
      fetchFn: async (_url, init) => {
        bodyTerkirim = typeof init?.body === 'string' ? init.body : '';
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: JSON.stringify({ items: [] }) } }],
            usage: { prompt_tokens: 50, completion_tokens: 10 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      },
    });
    expect(hasilLlm.berhasil).toBe(true);
    expect(bodyTerkirim).toContain('dokumen_pendukung');
    expect(bodyTerkirim).toContain('tor.pdf');
  });
});
