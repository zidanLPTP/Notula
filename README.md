# Notula.

**Ubah diskusi panjang menjadi rencana kerja yang rapi per proyek.**

Notula adalah ruang kerja komitmen berbasis proyek untuk mengubah obrolan rapat (ekspor teks) dan transkrip suara (`.srt`, `.vtt`, atau audio tertranskripsi) berbahasa Indonesia menjadi daftar tugas, keputusan, pertanyaan terbuka, dan catatan yang menaut langsung ke bukti kutipan segmennya.

---

## Ringkasan Cepat

| Aspek | Detail |
| --- | --- |
| **Stack Utama** | TypeScript, React 19, Vite, Tailwind CSS, Express 5, Drizzle ORM, PostgreSQL 16 |
| **Runtime** | Node.js `22.x` (lihat `.nvmrc`) |
| **Arsitektur** | Monorepo npm workspaces (`apps/web`, `apps/api`, `packages/nlp`, `packages/shared`) |
| **Skema Basis Data** | PostgreSQL 16 (`23` tabel, `tsvector` + `GIN`, `TIMESTAMPTZ`, `JSONB`, antrean `FOR UPDATE SKIP LOCKED`) |
| **Keamanan & Mutu** | `npm audit --omit=dev`: `0` kerentanan, SonarQube Security `A (0)`, Maintainability `A (615)`, Hotspots `A (0)` |
| **Pengujian** | Vitest (`v8` coverage `63.68%` Lines) + Playwright E2E (`16/16` skenario desktop & mobile) |

---

## Fitur Utama

- **Ekstraksi Terstruktur Lapis 0 (Lokal & Deterministik):** Mendukung ekspor chat WhatsApp (Android/iOS), Discord, Telegram, transkrip Zoom, subtitel `.srt`/`.vtt`, notulen berheading, tabel Markdown, email formal/berantai, hingga transkrip monolog/webinar panjang. Dilengkapi penyelesai tanggal relatif Bahasa Indonesia, pelacak penanggung jawab, deduplikasi lintas segmen, dan klasifier lokal tanpa ketergantungan jaringan.
- **Pemeriksaan Lanjutan Opsional (Lapis 1):** Kelola hingga 3 penyedia model kompatibel OpenAI (lokal seperti Ollama maupun cloud) langsung dari halaman **Pengaturan > Pemeriksaan Lanjutan**, lengkap dengan enkripsi kunci `AES-256-GCM`, penyensoran PII, validasi anti-SSRF, *failover* berurutan, dan *circuit breaker* otomatis ke mesin lokal bawaan.
- **Dokumen Pendukung Proyek Multimodal (Opsi B):** Unggah PDF, gambar (`PNG`/`JPG`/`WebP`), tabel `CSV`, Markdown, dan teks di halaman **Dokumen Pendukung** (`/projects/:id/documents`). Menggunakan `unpdf` pure-JS (tanpa native `canvas`), validasi *magic bytes*, deduplikasi `content_hash`, indeks **`tsvector` GIN** untuk sitasi dokumen di **Tanya Proyek** serta konteks tambahan ke 4 jenis item saat Pemeriksaan Lanjutan aktif. Mendukung pengayaan VLM opsional (dengan status jujur `partial_no_vlm` bila tidak aktif) dan titik sambung `RAG_SERVICE_URL` opsional untuk *sidecar* Python `HKUDS/RAG-Anything`.
- **Meja Koreksi & Side Peek:** Tinjau draf hasil ekstraksi berdampingan dengan naskah sumber bernomor segmen (`#001`), sorotan dua arah, usulan gabung lintas sumber, dan riwayat perubahan item.
- **Multi-View Proyek & Kalender Universal:** Tampilan **Papan Tugas** (Tab Status Penuh dengan *drag-and-drop*), **Daftar**, **Kalender Proyek**, dan **Kalender Universal** lintas proyek di `/calendar`.
- **Berbagi Tautan Tamu Tanpa Akun:** Bagikan proyek melalui tautan `/s/:token` dengan izin *Hanya Lihat* atau *Dapat Menyunting*, nama samaran tamu otomatis, penyembunyian naskah mentah bawaan, dan pencabutan akses instan.
- **Autentikasi Sesi & Email Transaksional (Resend):** Sesi `HttpOnly` + `argon2id` + perlindungan CSRF *Double-Submit Cookie*, verifikasi email (`/verify-email`), lupa/atur ulang kata sandi (`/forgot-password`, `/reset-password`) dengan token SHA-256 sekali pakai, anti-enumerasi, *cooldown* 60 detik, pencabutan seluruh sesi saat reset sandi, serta pembersihan token/sesi kedaluwarsa otomatis.
- **Privasi, Retensi & SEO Publik:** Kebijakan retensi naskah mentah per sumber (`hapus setelah diproses`, `7 hari`, `30 hari`, `simpan`), ekspor data akun JSON, hapus akun permanen, halaman `/privacy`, `robots.txt`, `sitemap.xml`, `llms.txt`, JSON-LD (`WebApplication` & `FAQPage`), serta `X-Robots-Tag: noindex, nofollow` pada seluruh rute privat dan autentikasi.

---

## Arsitektur Monorepo

```text
Notula/
├── apps/
│   ├── api/            # Express 5, Drizzle ORM, PostgreSQL 16, worker_threads, Resend, OpenAPI
│   └── web/            # React 19, Vite, Tailwind CSS, TanStack Query, SEO build-time
├── packages/
│   ├── nlp/            # Mesin ekstraksi Lapis 0 (mode adaptif, tanggal, PJ, klasifier lokal)
│   └── shared/         # Kontrak skema Zod & tipe bersama lintas workspace
├── e2e/                # Pengujian end-to-end Playwright (desktop & mobile)
├── docker/             # Dockerfile multi-stage (non-root) & docker-compose.yml produksi
├── scripts/            # backup.sh (pg_dump terkompresi + rotasi otomatis)
└── .github/workflows/  # CI: build, lint, typecheck, test, nlp:eval, E2E, audit, docker build
```

---

## Memulai Secara Lokal

### Prasyarat

- **Node.js** `22.x` (lihat `.nvmrc`) dan **npm** `10.x`+
- **PostgreSQL** `16` atau lebih baru
- Alat build C++ (hanya jika prebuilt `argon2` tidak tersedia saat `npm install`)

### Langkah Pemasangan

1. **Pasang dependensi:**
   ```bash
   npm install
   ```
2. **Salin berkas konfigurasi lingkungan:**
   ```bash
   cp .env.example .env
   ```
   Sesuaikan minimal `DATABASE_URL`, `SESSION_SECRET`, dan `ENCRYPTION_KEY`.
3. **Migrasi & data contoh (opsional):**
   Migrasi skema (`0000` sampai `0006`, total **23 tabel**) berjalan otomatis secara idempoten saat API dijalankan. Untuk mengisi 1 akun dan proyek demo lokal (ditolak otomatis saat `NODE_ENV=production`):
   ```bash
   DEMO_SEED_PASSWORD="ganti-sandi-lokal" npm run seed:basic
   ```
4. **Jalankan mode pengembangan (API + Web):**
   ```bash
   npm run dev
   ```
   - Aplikasi Web: `http://localhost:5173`
   - API & Referensi OpenAPI: `http://localhost:3001/api/docs`

> **Catatan Transkripsi Suara Lokal:** Untuk mengaktifkan transkripsi suara penuh langsung di perangkat tanpa layanan eksternal, tempatkan berkas bobot model secara manual di `apps/web/public/models/whisper-tiny-id.bin` (diabaikan oleh `.gitignore`). Tanpanya, Notula tetap berjalan normal melalui impor `.srt`/`.vtt`, pratinjau manual, atau layanan eksternal opsional.

---

## Konfigurasi Lingkungan Utama

Lihat [.env.example](.env.example) untuk daftar lengkap. Variabel penting untuk produksi:

| Variabel | Wajib Produksi | Keterangan |
| --- | --- | --- |
| `NODE_ENV` | Ya | Set `production` di server produksi. |
| `DATABASE_URL` | Ya | String koneksi PostgreSQL 16+. |
| `DATABASE_SSL` / `DATABASE_SSL_CA` | Opsional | Set `true` bila memakai *managed PostgreSQL* yang mewajibkan TLS (verifikasi sertifikat aktif). |
| `SESSION_SECRET` | Ya | Rahasia acak minimal 32 karakter (server gagal cepat bila kosong di produksi). |
| `ENCRYPTION_KEY` | Ya | Kunci acak minimal 32 karakter untuk enkripsi `AES-256-GCM` kunci API pengguna. |
| `TRUST_PROXY` | Ya | Set `1` jika di belakang 1 lapis reverse proxy (Nginx/Caddy/Coolify). |
| `APP_URL` / `CORS_ORIGIN` | Ya | URL publik aplikasi untuk tautan email & whitelist CORS. |
| `VITE_SITE_URL` | Disarankan | *Build-time arg* Docker untuk `canonical`, `og:url`, dan `sitemap.xml`. |
| `API_DOCS_ENABLED` | Opsional | Bawaan `false` pada Docker Compose produksi. |
| `RESEND_API_KEY` / `EMAIL_FROM` / `EMAIL_REPLY_TO` | Opsional | Kredensial Resend (jangan pernah gunakan prefix `VITE_`). |
| `AUTH_REQUIRE_EMAIL_VERIFICATION` | Opsional | Bawaan `false`; set `true` setelah domain pengirim Resend terverifikasi (`SPF`/`DKIM`/`DMARC`). |
| `DOCUMENTS_STORAGE_DIR` | Opsional | Direktori penyimpanan berkas dokumen pendukung (bawaan `./data/documents`, volume Docker `notula_docsdata`). |
| `UPLOAD_MAX_DOC_MB` / `UPLOAD_MAX_PDF_PAGES` | Opsional | Batas unggahan dokumen pendukung (bawaan `10` MB dan `100` halaman PDF). |
| `RAG_SERVICE_URL` | Opsional | URL opsional *sidecar* Python `HKUDS/RAG-Anything` (`POST /parse`); dibiarkan kosong secara bawaan. |
| `DEMO_SEED_PASSWORD` | Khusus lokal | Hanya untuk `npm run seed:basic` (ditolak saat `NODE_ENV=production`). |

---

## Deployment Produksi (Docker Compose)

Notula dikemas dalam satu container runtime ringan (`node:22-slim`, non-root user `notula`) yang menyajikan API sekaligus SPA statis `apps/web/dist`, serta diikat ke `127.0.0.1:3001` agar aman di belakang reverse proxy HTTPS host (Caddy/Nginx/Coolify).

1. **Siapkan variabel lingkungan:**
   ```bash
   export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
   export SESSION_SECRET="$(openssl rand -hex 32)"
   export ENCRYPTION_KEY="$(openssl rand -hex 32)"
   export APP_URL="https://notula.domain-anda.id"
   export VITE_SITE_URL="https://notula.domain-anda.id"
   export CORS_ORIGIN="https://notula.domain-anda.id"
   ```
2. **Bangun dan jalankan stack:**
   ```bash
   docker compose -f docker/docker-compose.yml up -d --build
   ```
3. **Verifikasi kesehatan layanan:**
   ```bash
   curl -fsS http://127.0.0.1:3001/health
   ```

### Cadangan Basis Data Berkala

Skrip `scripts/backup.sh` memakai `pg_dump` (PostgreSQL client `>= 16`), memvalidasi integritas dengan `gzip -t`, dan melakukan rotasi otomatis cadangan lama (bawaan `14` hari):

```bash
DATABASE_URL="postgresql://notula:SANDI@127.0.0.1:5432/notula" \
  BACKUP_DIR=/var/backups/notula \
  RETENTION_DAYS=14 \
  bash scripts/backup.sh
```

> **Catatan Retensi Fisik MVCC:** Penghapusan naskah mentah menjalankan `VACUUM (ANALYZE)` di luar transaksi untuk menandai ruang kosong (*dead tuples*) agar dapat dipakai ulang dan memperbarui statistik kueri; operasi ini tidak langsung mengecilkan ukuran berkas disk ke sistem operasi.

---

## Pengujian, Evaluasi & Ringkasan Mutu

```bash
npm run build         # Build seluruh workspace (shared, nlp, api, web)
npm run lint          # Pemeriksaan ESLint (--max-warnings=0)
npm run typecheck     # Pemeriksaan tipe TypeScript ketat
npm test              # Uji unit & integrasi Vitest
npm run test:coverage # Laporan coverage Vitest (v8) ke coverage/lcov.info
npm run test:e2e      # Uji end-to-end Playwright (desktop & mobile)
npm run nlp:eval      # Evaluasi pipeline ekstraksi pada set pengembangan
```

### Snapshot Kualitas Terbaru

- **Cakupan Baris Vitest (`v8`):** Total **`63.68%` Lines** (`62.59%` Stmts / `52.98%` Branches / `46.69%` Funcs)
  - `packages/nlp`: **`93.97%`** Lines (`91.91%` Stmts / `82.19%` Branches / `96.54%` Funcs)
  - `packages/shared`: **`83.19%`** Lines (`81.97%` Stmts)
  - `apps/api`: **`76.64%`** Lines (`74.64%` Stmts / `58.66%` Branches / `79.28%` Funcs)
  - `apps/web`: **`24.39%`** Lines (alur halaman UI diuji penuh lewat Playwright E2E)
- **Playwright E2E:** **`16/16`** skenario lulus (`chromium-desktop` & `chromium-mobile`), termasuk alur `/forgot-password`, `/reset-password`, `/verify-email`, dan status verifikasi email di `/settings/general`.
- **SonarQube Lokal:** Security **`A (0)`**, Reliability **`C (39)`**, Maintainability **`A (615)`**, Hotspots **`A (0)`**, Duplications **`1.5%`** (New Code **`0.0%`**), Coverage gabungan line+branch **`57.6%`**.
- **Keamanan Dependensi:** `npm audit --omit=dev` melaporkan **`0 vulnerabilities`**.
- **Evaluasi NLP (`nlp-v4-verified`):** *Heldout* `Macro-F1 0.7767`, `dev` `0.7899` (empat tag rilis: `nlp-v1-baseline`, `nlp-v2-verified`, `nlp-v3-verified`, `nlp-v4-verified`).

---

## Alur Demo 10 Menit

1. **Menit 0-2 (Masuk & Buat Proyek):** Buka `/`, daftar atau masuk lewat `/login`, lalu buat proyek baru dengan nama, kategori, dan warna penanda.
2. **Menit 2-4 (Impor Sumber Teks / Transkrip):** Buka `+ Tambah Sumber`, tempel percakapan grup berbahasa Indonesia (berisi tugas, keputusan, pertanyaan, dan tanggal relatif seperti *"besok"* atau *"Jumat depan"*), lalu simpan.
3. **Menit 4-6 (Meja Koreksi & Side Peek):** Tinjau draf hasil ekstraksi, buka *Side Peek* untuk mengecek kutipan bukti bernomor `#001`, sunting penanggung jawab/tenggat bila perlu, lalu klik **Terima**.
4. **Menit 6-8 (Multi-View & Kalender Universal):** Pindah antara **Papan Tugas** dan **Kalender Proyek**, lalu buka **Kalender Universal** di `/calendar` untuk melihat jadwal lintas proyek.
5. **Menit 8-9 (Berbagi Tamu Tanpa Akun):** Klik **Bagikan**, buat tautan tamu (*Hanya Lihat* atau *Dapat Menyunting*), buka `/s/:token` di jendela penyamaran, lalu uji pencabutan tautan.
6. **Menit 9-10 (Privasi, Ekspor & Status Email):** Tunjukkan status verifikasi email di `/settings/general`, ekspor `export.json` di `/settings/privacy`, serta halaman publik `/privacy`.
