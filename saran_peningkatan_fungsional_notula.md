# Saran Peningkatan Fungsional & UX Notula (Tanpa Melebarkan Lingkup)

Dokumen ini merangkum empat peningkatan terukur yang diadaptasi dari pola interaksi alat kolaborasi dokumen modern, disesuaikan sepenuhnya dengan ruang lingkup dan arsitektur **Notula** yang sudah berjalan. Keempatnya memanfaatkan endpoint API dan skema basis data yang sudah tersedia tanpa menambah tabel baru maupun mengubah mesin ekstraksi (`packages/nlp`).

---

## Ringkasan Dampak & Kesiapan Teknis

| # | Peningkatan | Masalah yang Diselesaikan | Efek Fungsional | Dampak Skema / NLP |
|---|---|---|---|---|
| 1 | **Sorot Kutipan Segmen → Buat Item Manual** | Item manual kehilangan jejak bukti ketika mesin melewatkan komitmen implisit | Menjaga prinsip *"selalu ada bukti"* meski mesin meleset | Nol perubahan DB; memakai `POST /api/v1/items` |
| 2 | **Perbandingan Sisi-ke-Sisi di Modal `Tinjau Gabung`** | Pengguna ragu menggabungkan usulan karena takut tenggat/PJ lama tertimpa | Keputusan penggabungan manusia lebih aman & transparan | Nol perubahan DB; memakai `POST /api/v1/items/:id/merge` |
| 3 | **Kalimat Tunggal Manusiawi pada Riwayat `Side Peek`** | Log `item_events` masih terasa teknis dan kurang komunikatif | Riwayat perubahan & aktivitas tamu kucing langsung terbaca | Nol perubahan DB; murni pemformatan UI di `SidePeekItem` |
| 4 | **Copywriting Perbandingan Jujur di Landing Page & Laporan** | Risiko produk disamakan dengan Notion/Obsidian atau dikira alat manajemen proyek berat | Posisi produk tajam untuk pengguna & penguji KP | Nol perubahan kode backend; pembaruan `HalamanUtama.tsx` & `strings/id.ts` |

---

## 1. Sorot Kutipan Segmen untuk Membuat Item Manual

### Alasan Penggunaan
Berdasarkan hasil evaluasi pada Set Uji Beku, tingkat *recall* ekstraksi tugas Lapis 0 berada di kisaran `67%`. Artinya, sekitar sepertiga komitmen bernada sangat implisit atau percakapan santai masih berpotensi terlewat oleh aturan maupun klasifier. Saat ini, pengguna memang dapat menambahkan item atau catatan secara manual di Meja Koreksi, tetapi item manual tersebut berdiri sendiri tanpa tautan ke baris percakapan asalnya.

### Cara Kerja & Efek Fungsional
- Pengguna memblok potongan kalimat di dalam satu baris segmen bernomor (`#001`, `#002`, dst.) pada **Meja Koreksi** atau **Detail Sumber**.
- Muncul tombol mengambang ringkas **`+ Jadikan Tugas / Catatan`** tepat di dekat seleksi teks.
- Ketika diklik, formulir tambah item manual otomatis terisi oleh kutipan teks yang diblok (`quote`) dan terikat pada `source_id` serta `segment_id` baris tersebut.
- **Efeknya:** Prinsip utama Notula (*"selalu ada bukti"*) tetap terpenuhi 100% baik untuk temuan otomatis maupun item yang ditambahkan manual oleh manusia.

### Batas Implementasi (Menjaga Kode Tetap Ramping)
- Cukup dukung seleksi teks di dalam **satu elemen segmen yang sama** menggunakan `window.getSelection()` standar peramban.
- Jangan membangun *parser* seleksi lintas banyak segmen sekaligus agar kode tetap sederhana dan bebas bug posisi karakter.

---

## 2. Pilihan Sisi-ke-Sisi (*Side-by-Side Choice*) di Modal `Tinjau Gabung`

### Alasan Penggunaan
Notula melarang penggabungan otomatis (*auto-merge*) meskipun kemiripan antar-item mencapai `≥ 90%` agar manusia selalu memegang kendali penuh. Namun, apabila pengguna hanya melihat lencana *"Mirip dengan #NTL-004 di Papan. Gabungkan?"* tanpa rincian perbedaan keduanya, pengguna akan ragu apakah nama penanggung jawab atau tenggat pada item lama akan tertimpa oleh item baru.

### Cara Kerja & Efek Fungsional
- Saat pengguna menekan tombol **`Tinjau Gabung`**, modal menampilkan dua kartu secara berdampingan:
  - **Sisi Kiri:** Item terverifikasi yang sudah ada di Papan (`#NTL-xxx`), lengkap dengan judul, PJ, dan tenggat saat ini.
  - **Sisi Kanan:** Temuan baru dari sumber terbaru beserta kutipan bukti pemicunya.
- Pengguna dapat memilih atribut mana yang ingin dipertahankan (misalnya mempertahankan tenggat lama atau memakai tenggat baru) sebelum menekan tombol konfirmasi **`Gabungkan`**.
- **Efeknya:** Mengurangi risiko kesalahan pengguna saat menggabungkan komitmen lintas rapat dan memperjelas nilai jual fitur *"manusia memutuskan"* saat didemokan.

### Batas Implementasi
- Memakai endpoint `POST /api/v1/items/:id/merge` dan `PATCH /api/v1/items/:id` yang sudah ada.
- Tidak perlu menampilkan angka persentase kemiripan mentah (`"90%"`) sesuai aturan antarmuka Notula.

---

## 3. Kalimat Tunggal Manusiawi pada Riwayat Aktivitas `Side Peek`

### Alasan Penggunaan
Notula sudah menyimpan jejak audit terstruktur di tabel `item_events` beserta identitas anonim tamu bertema kucing (seperti *"Kucing Gendut"* atau *"Mpus Bulu"*). Apabila riwayat ini ditampilkan dengan istilah mentah seperti `status_changed: todo -> doing` atau `due_changed`, pengguna non-teknis akan kesulitan memindainya dengan cepat.

### Cara Kerja & Efek Fungsional
- Setiap entri pada tab/bagian Riwayat di **`SidePeekItem`** diformat menjadi satu kalimat Bahasa Indonesia yang utuh dan natural:
  - *"Kucing Gendut memindahkan status dari Perlu dikerjakan ke Dikerjakan."*
  - *"Zidan mengubah tenggat menjadi 25 Des 2026."*
  - *"Zidan menggabungkan bukti dari #NTL-009 ke item ini."*
- **Efeknya:** Kolaborasi tamu tanpa login terasa hidup, riwayat perubahan mudah diaudit tanpa istilah teknis, dan seluruh teks tetap terpusat di `apps/web/src/strings/id.ts`.

### Batas Implementasi
- Cukup menambahkan fungsi pemformat pesan di lapisan presentasi frontend berdasarkan `type` dan `payload` `item_events` yang sudah dikembalikan oleh `GET /api/v1/items/:id`.

---

## 4. *Copywriting* Perbandingan Jujur di Landing Page & Laporan KP

### Alasan Penggunaan
Karena produk ini bernama **Notula**, pengguna atau dosen penguji berpotensi membandingkannya dengan alat pencatat populer seperti Notion, Obsidian, atau aplikasi manajemen proyek umum. Klaim yang terlalu muluk justru menurunkan kredibilitas, sedangkan penjelasan batas yang jujur mempertegas fokus masalah yang diselesaikan.

### Cara Kerja & Efek Fungsional
- **Pada Landing Page (`/`):** Menyertakan blok ringkas *"Kapan memakai Notula vs alat catatan biasa"*:
  - Gunakan **Notion / Obsidian** bila kamu ingin membangun basis pengetahuan pribadi, catatan bebas bertaut, atau wiki tim jangka panjang.
  - Gunakan **Notula** bila kamu punya tumpukan chat diskusi atau rekaman rapat dan ingin memerasnya menjadi daftar tugas, penanggung jawab, serta tenggat berbukti kutipan tanpa memaksa seluruh anggota tim membuat akun.
- **Pada Laporan KP (Bab 4 Analisis Kebutuhan & Bab 8 Pembahasan):** Menyajikan tabel perbandingan dua sisi yang objektif—mencantumkan keunggulan Notula (resolusi tanggal relatif Indonesia, bukti kutipan wajib, berbagi tamu tanpa login, berjalan di CPU lokal) sekaligus mengakui keterbatasannya (bukan *block editor* penuh dan tidak memantau grup chat secara otomatis).
- **Efeknya:** Nol risiko bug teknis, memperjelas *positioning* produk di mata pengguna, dan memperkuat validitas akademis laporan Kerja Praktik.

---

## Urutan Prioritas Eksekusi (Bila Diterapkan Sebelum Demo)

1. **Kalimat Manusiawi di Riwayat `Side Peek`** *(paling cepat, ± 15 menit, nol risiko)*.
2. **Perbandingan Sisi-ke-Sisi di Modal `Tinjau Gabung`** *(dampak visual tinggi saat demo lintas sumber)*.
3. **Sorot Kutipan Segmen → Buat Item Manual** *(melengkapi alur bukti manual di Meja Koreksi)*.
4. **Blok Perbandingan Jujur di Landing Page & Laporan KP** *(pembaruan teks `strings/id.ts` dan naskah laporan)*.