# Notula

Ruang kerja pengelolaan komitmen dan rencana kerja berbasis proyek berbahasa Indonesia dari masukan **Teks** dan **Audio**.

## Fitur Utama
- **Pengelolaan Proyek & Beranda Terfokus:** atur proyek dengan konteks bahasan, penanda warna terkalibrasi (mode **Light** dan **Dark**), serta onboarding cepat tanpa langkah berbelit.
- **Keamanan & Privasi Bawaan:** autentikasi cookie `httpOnly` dengan hashing kata sandi `argon2id` (`crypto.scrypt` fallback), proteksi CSRF *Double-Submit Cookie*, header keamanan `helmet`, dan halaman pemberitahuan privasi (`/privacy`).
- **Arsitektur Modular Monorepo:** pemisahan bersih antara antarmuka web (`apps/web`), layanan API + SQLite (`apps/api`), kontrak bersama (`packages/shared`), dan modul pemrosesan bahasa (`packages/nlp`).

## Teknologi
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Hook Form + Zod, `@fontsource/*`, `lottie-react`
- **Backend:** Node.js LTS, Express, TypeScript, SQLite (`better-sqlite3`) + Drizzle ORM, Pino, OpenAPI 3.1 (`zod-to-openapi` + Scalar `/api/docs`)
- **Pengujian:** Vitest, Supertest, Playwright, ESLint, Prettier

## Menjalankan Secara Lokal

1. Pastikan memakai Node.js LTS (lihat `.nvmrc`):
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env` dan sesuaikan nilainya bila perlu.
3. Isi satu contoh data awal *(opsional)*:
   ```bash
   npm run seed:basic
   ```
4. Jalankan server pengembangan (API & Web):
   ```bash
   npm run dev
   ```
5. Buka antarmuka web di `http://127.0.0.1:5173` dan dokumentasi API interaktif di `http://127.0.0.1:3001/api/docs`.

## Perintah Pemeriksaan
```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run nlp:eval
```
