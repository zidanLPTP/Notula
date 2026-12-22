# Notula.

**Ubah diskusi panjang menjadi rencana kerja yang rapi per proyek.**

Notula membantu tim mahasiswa, panitia, komunitas, maupun pengembang mengubah percakapan obrolan (ekspor teks) dan transkrip suara (`.srt` / `.vtt` / audio tertranskripsi) menjadi daftar tugas, keputusan, pertanyaan terbuka, dan catatan yang terverifikasi.

---

## Ringkasan Fitur

- **Ekstraksi Terstruktur Lapis 0 (Luring & Deterministik):** Pengurai teks otomatis (chat bertimestamp, transkrip subtitel, dialog polos, teks bebas), penyelesai tanggal relatif Bahasa Indonesia, pelacak penanggung jawab, dan klasifier lokal 5 kelas tanpa ketergantungan jaringan.
- **Pemeriksaan Lanjutan Opsional (Lapis 1):** Dukungan pengelolaan hingga 3 model penyedia kompatibel OpenAI (lokal seperti Ollama maupun eksternal dengan kunci terenkripsi AES-256-GCM dan penyensoran PII) di halaman Pengaturan > Pemeriksaan Lanjutan, lengkap dengan failover berurutan dan *circuit breaker* otomatis ke mesin bawaan. Aplikasi tetap 100% berfungsi saat mode ini tidak diaktifkan.
- **Meja Koreksi & Side Peek:** Tinjau draf hasil ekstraksi, lihat bukti kutipan bernomor segmen, kelola usulan gabung lintas sumber, dan ubah menjadi item papan.
- **Multi-View Proyek & Kalender Universal:** Tampilan Daftar, Papan Tugas (Tab Status Penuh), dan Kalender per proyek maupun Kalender Universal lintas proyek.
- **Berbagi Tautan Tamu Tanpa Akun:** Bagikan proyek atau sumber tertentu dalam mode lihat atau ubah dengan nama samaran tamu acak, pembatasan izin ketat, dan penyensoran nomor telepon.
- **Privasi & Kendali Data:** Kebijakan retensi per sumber (`hapus setelah diproses`, `7 hari`, `30 hari`, `simpan`), ekspor data akun JSON, dan hapus akun permanen.

---

## Prasyarat

- **Node.js** `22.x` (lihat `.nvmrc`)
- **npm** `10.x` atau lebih baru
- **PostgreSQL** `16` atau lebih baru
- **Alat build C++** (untuk kompilasi native `argon2` saat `npm install` jika prebuilt tidak tersedia)

---

## Pemasangan & Menjalankan Secara Lokal

1. **Pasang dependensi:**
   ```bash
   npm install
   ```
2. **Salin berkas konfigurasi lingkungan:**
   ```bash
   cp .env.example .env
   ```
   Sesuaikan variabel PostgreSQL & keamanan di `.env`:
   - `DATABASE_URL`: string koneksi PostgreSQL (mis. `postgresql://user:sandi@localhost:5432/notula`).
   - `DB_POOL_MAX`: batas koneksi pool API utama (bawaan `10`, ditambah `2` untuk `worker_threads`).
   - `DB_IDLE_TIMEOUT_MS`: waktu tunggu koneksi menganggur dalam milidetik (bawaan `30000`).
   - `DB_SCHEMA` *(opsional)*: nama schema target jika ingin memisahkan dari `public`.
   - `TEST_DATABASE_URL` *(khusus pengujian)*: basis data terpisah untuk `npm test` / `npm run test:e2e`.
   - `SESSION_SECRET` dan `ENCRYPTION_KEY`: minimal 32 karakter acak.
3. **Migrasi skema dari nol & data contoh awal:**
   Skema PostgreSQL 16 berisi **21 tabel** (termasuk `auth_tokens`, `users.email_verified_at`, `llm_providers`, kolom `search_tsv` + indeks `GIN`, `TIMESTAMPTZ`, `JSONB`, dan antrean `FOR UPDATE SKIP LOCKED`) dimigrasi otomatis saat API/seed berjalan. Untuk mengisi 1 data contoh awal (khusus non-produksi, wajib mengisi `DEMO_SEED_PASSWORD`):
   ```bash
   DEMO_SEED_PASSWORD="ganti-sandi-lokal" npm run seed:basic
   ```
4. **Jalankan mode pengembangan (API + Web):**
   ```bash
   npm run dev
   ```
   - Aplikasi Web: `http://localhost:5173`
   - API & Dokumentasi Interaktif OpenAPI: `http://localhost:3001/api/docs`

> **Catatan Transkripsi Suara Lokal:** Jika ingin mengaktifkan transkripsi suara penuh di perangkat tanpa layanan eksternal, letakkan berkas bobot model secara manual di `apps/web/public/models/whisper-tiny-id.bin` (berkas `.bin` diabaikan oleh `.gitignore`). Tanpanya, aplikasi tetap berjalan normal lewat impor `.srt`/`.vtt`, pratinjau manual, atau layanan eksternal opsional.

---

## Deployment VPS Linux Kecil & Docker

> **Catatan Lingkungan Hosting:** Notula menggunakan **PostgreSQL 16** (pencarian `tsvector` + indeks `GIN`, antrean `SELECT ... FOR UPDATE SKIP LOCKED`, `TIMESTAMPTZ`, dan `JSONB`), modul `argon2`, serta `worker_threads` untuk pemrosesan latar belakang. Gunakan **VPS Linux kecil** (1 vCPU, 1–2 GB RAM) dengan **Docker** dan reverse proxy (Caddy/Nginx/Coolify).
>
> **Catatan Retensi Fisik MVCC:** Penghapusan naskah mentah menjalankan `VACUUM (ANALYZE)` di luar transaksi untuk menandai ruang kosong (*dead tuples*) agar dapat dipakai ulang dan memperbarui statistik kueri; operasi ini tidak langsung mengecilkan ukuran berkas disk ke sistem operasi.

### Menjalankan dengan Docker Compose

1. Siapkan variabel lingkungan di VPS (atau berkas `.env` di folder `docker/`):
   ```bash
   export SESSION_SECRET="$(openssl rand -hex 32)"
   export ENCRYPTION_KEY="$(openssl rand -hex 32)"
   export APP_URL="https://notula.domain-anda.id"
   export VITE_SITE_URL="https://notula.domain-anda.id"
   export CORS_ORIGIN="https://notula.domain-anda.id"
   # Opsional jika memakai managed PostgreSQL bertls:
   # export DATABASE_SSL="true"
   # Aktifkan setelah domain pengirim Resend terverifikasi (SPF/DKIM/DMARC):
   # export RESEND_API_KEY="re_..."
   # export EMAIL_FROM="Notula <noreply@domain-anda.id>"
   # export AUTH_REQUIRE_EMAIL_VERIFICATION="true"
   ```
   Catatan: `VITE_SITE_URL` adalah *build-time arg* Docker untuk menghasilkan `canonical`, `og:url`, dan `sitemap.xml`; `SESSION_SECRET` dan `ENCRYPTION_KEY` wajib diisi eksplisit saat `NODE_ENV=production`. Compose memetakan port API ke `127.0.0.1:3001` agar aman di belakang reverse proxy host.
2. Bangun dan jalankan container produksi (satu container API melayani berkas statis web + endpoint API):
   ```bash
   docker compose -f docker/docker-compose.yml up -d --build
   ```
3. Periksa kesehatan layanan:
   ```bash
   curl -fsS http://127.0.0.1:3001/health
   ```

### Cadangan Basis Data Berkala

Gunakan `scripts/backup.sh` melalui cron harian (membutuhkan `postgresql-client` versi 16+) untuk mencadangkan PostgreSQL via `pg_dump` terkompresi beserta rotasi otomatis cadangan lama (bawaan 14 hari):

```bash
DATABASE_URL="postgresql://notula:sandi@localhost:5432/notula" BACKUP_DIR=/var/backups/notula RETENTION_DAYS=14 bash scripts/backup.sh
```

---

## Perintah Pengujian & Verifikasi

```bash
npm run build       # Build seluruh workspace (shared, nlp, api, web)
npm run lint        # Pemeriksaan ESLint (--max-warnings=0)
npm run typecheck   # Pemeriksaan tipe TypeScript ketat
npm test            # Uji unit & integrasi Vitest
npm run test:coverage # Laporan cakupan kode Vitest (v8) ke coverage/lcov.info
npm run test:e2e    # Uji end-to-end Playwright (desktop & mobile)
npm run nlp:eval    # Evaluasi pipeline ekstraksi pada set pengembangan
```

Catatan mutu baseline terbaru: `Security A (0)`, `Reliability C (39)`, `Maintainability A (622)`, `Hotspots A (0)`, duplikasi `1.5%`, serta cakupan baris Vitest `62.31%` (`packages/nlp` `93.97%`, `packages/shared` `83.19%`, `apps/api` `76.49%`, `apps/web` `20.66%`; `SonarQube` gabungan line+branch `57.2%`).

---

## Skrip Demo 10 Menit

1. **Menit 0–2 (Masuk & Buat Proyek):** Buka `/`, masuk lewat `/login` (atau daftar di `/register`), lalu buat proyek baru dengan nama, kategori, dan warna semantik.
2. **Menit 2–4 (Impor Sumber Teks / Transkrip):** Buka `+ Tambah Sumber`, tempelkan percakapan grup berbahasa Indonesia (mengandung tugas, keputusan, pertanyaan, dan tanggal relatif seperti *"besok"* atau *"Jumat depan"*), lalu klik simpan.
3. **Menit 4–6 (Meja Koreksi & Side Peek):** Buka proyek -> Meja Koreksi, tinjau draf hasil ekstraksi, buka *Side Peek* untuk melihat kutipan segmen bukti bernomor `#001`, perbaiki penanggung jawab atau tenggat jika perlu, lalu klik **Terima**.
4. **Menit 6–8 (Multi-View & Kalender Universal):** Pindah ke tampilan **Papan** dan **Kalender Proyek**, lalu buka **Kalender Universal** di `/calendar` untuk melihat seluruh agenda lintas proyek.
5. **Menit 8–9 (Berbagi Tamu Tanpa Akun):** Klik **Bagikan**, buat tautan tamu izin *Lihat* atau *Ubah*, lalu buka tautan `/s/:token` di jendela penyamaran (tamu mendapat identitas acak tanpa login).
6. **Menit 9–10 (Privasi, OpenAPI, & Ekspor Akun):** Tunjukkan `/settings/privacy` untuk mengunduh `export.json` serta `/api/docs` sebagai dokumentasi API interaktif.
