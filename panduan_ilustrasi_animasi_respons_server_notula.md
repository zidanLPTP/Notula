# Panduan Ilustrasi & Animasi Respons Server · Notula

Dokumen ini berisi daftar konsep ilustrasi SVG, pose maskot **Shiro** (kucing putih telinga kanan hitam) dan **Kuro** (kucing hitam senyum jail), teks/dialog yang ramah pengguna, serta ide animasi ringan untuk berbagai status respons server di aplikasi **Notula**.

---

## 1. Prinsip Desain & Animasi

- **Konsisten *Editorial Cartoonize*:** Garis batas tegas (`#191918`), bayangan offset solid (`box-shadow` komik), aksen stabilo kuning (`#FEF08A` / `#FDE047`), dan warna status hijau (`#186A42`) / merah bata (`#AF3011`).
- **Tetap Bersahabat & Tidak Menakutkan:** Meskipun ada adegan lucu (seperti Kuro bergaya "satpam galak" di `401`), pastikan ekspresi tetap chibi/kartun agar tidak terasa mengancam atau menyalahkan pengguna.
- **Ringan & Ramah Aksesibilitas:**
  - Utamakan animasi CSS/SVG sederhana (`transform`, `opacity`) dengan durasi `150–450 ms`.
  - Patuhi `prefers-reduced-motion: reduce` (hentikan loop animasi dan tampilkan pose statis).
- **Bahasa Manusiawi:** Hindari jargon teknis mentah (seperti *stack trace*, `PostgreSQL`, `JSONB`, `500 Internal Server Error`) di teks utama; cukup tampilkan kode status kecil di pil monospasi jika diperlukan.

---

## 2. Daftar Status Error Klien (4xx)

### `400 Bad Request` — Input Tidak Valid / Ada yang Keliru
- **Konsep Visual:** **Shiro** memiringkan kepala dengan satu tanda tanya kuning (`?`) di atas telinga, sambil memegangi selembar kertas formulir yang terlipat terbalik.
- **Animasi:** Kepala Shiro miring ke kanan-kiri pelan (`rotate(-6deg)` ↔ `6deg`), tanda tanya memantul kecil sekali saat muncul.
- **Dialog / Copywriting:**
  - **Judul:** *"Hmm, ada isian yang belum pas nih."*
  - **Deskripsi:** *"Coba periksa lagi bagian yang ditandai merah sebelum mengirim ulang."*
  - **Tombol:** `Cek ulang isian`

### `401 Unauthorized` — Belum Masuk / Sesi Habis
- **Konsep Visual:** **Kuro** berperan jadi satpam penjaga pintu—memakai topi kecil atau kacamata hitam miring, mengacungkan **pistol mainan gabus (*pop-gun* / pistol semprot air kartun)** atau **senter besar** ke arah layar dengan gaya sok tegas tapi tetap lucu, sementara **Shiro** mengintip bingung dari balik bahunya.
- **Animasi:**
  - Kuro melompat kecil masuk dari samping (`translateY(8px)` → `0`), senter/pistol mainan sedikit bergetar (*recoil* lucu) dengan garis komik `"HALT!"` atau `"EH?"`.
  - Alis Kuro naik-turun satu kali.
- **Dialog / Copywriting:**
  - **Judul:** *"Eh, kamu siapa? Aku belum kenal nih!"*
  - **Deskripsi:** *"Sesi masukmu sudah berakhir atau kamu belum login. Masuk dulu ya supaya bisa buka ruang kerjamu."*
  - **Tombol:** `Masuk sekarang`

### `403 Forbidden` — Tidak Punya Akses / Area Terbatas
- **Konsep Visual:** **Kuro** duduk di depan pintu bertuliskan **`KHUSUS PEMILIK`** sambil menyilangkan tangan dan menggeleng jail; ada garis pita kuning-hitam melintang di depan pintu.
- **Animasi:** Tangan Kuro bersedekap, kepala menggeleng halus dua kali saat kartu muncul; pita kuning sedikit bergoyang.
- **Dialog / Copywriting:**
  - **Judul:** *"Waduh, area ini khusus pemilik proyek."*
  - **Deskripsi:** *"Akun atau tautan tamu ini tidak punya izin untuk mengubah atau membuka halaman tersebut."*
  - **Tombol:** `Kembali ke beranda`

### `404 Not Found` — Halaman atau Proyek Tidak Ditemukan
- **Konsep Visual:** **Shiro** membawa kaca pembesar besar mengintip ke dalam kardus kosong yang hanya berisi satu tulang ikan kering dan sarang laba-laba kecil; **Kuro** mengangkat bahu di sampingnya.
- **Animasi:** Kaca pembesar bergeser pelan ke kiri dan kanan seperti sedang mencari sesuatu, sementara mata Shiro mengikuti arah kaca pembesar.
- **Dialog / Copywriting:**
  - **Judul:** *"Halaman ini sepertinya sudah kabur..."*
  - **Deskripsi:** *"Tautan yang kamu buka tidak ditemukan, mungkin sudah dipindahkan atau dihapus pemiliknya."*
  - **Tombol:** `Balik ke daftar proyek`

### `409 Conflict` — Data Ganda / Perubahan Bentrok
- **Konsep Visual:** **Shiro** dan **Kuro** saling berhadapan menarik satu lembar tugas yang sama dari dua arah berlawanan (gaya komik tarik-tambang), dengan percikan garis kaget di tengah.
- **Animasi:** Kertas di tengah sedikit bergetar ke kiri-kanan (`translateX(-2px)` ↔ `2px`) seolah ditarik dua kucing.
- **Dialog / Copywriting:**
  - **Judul:** *"Ups, datanya barusan ikut berubah."*
  - **Deskripsi:** *"Ada perubahan baru yang bentrok dengan tindakanmu. Muat ulang sebentar supaya kamu melihat versi paling baru."*
  - **Tombol:** `Muat ulang data`

### `413 Payload Too Large` — Berkas / Audio Terlalu Besar
- **Konsep Visual:** **Shiro** kewalahan menahan tumpukan raksasa berkas `.mp3` dan kertas chat yang lebih tinggi dari badannya, keringat kartun menetes di pipi.
- **Animasi:** Tumpukan kertas sedikit oleng ke kiri-kanan, tetesan keringat meluncur turun lalu menghilang.
- **Dialog / Copywriting:**
  - **Judul:** *"Waduh, berkasnya kepenuhan!"*
  - **Deskripsi:** *"Ukuran rekaman atau dokumen melewati batas maksimal. Coba potong durasinya atau kompres sebentar lalu unggah lagi."*
  - **Tombol:** `Pilih berkas lain`

### `422 Unprocessable Content` — Format Berkas / Audio Tidak Didukung
- **Konsep Visual:** **Kuro** mengendus berkas aneh sambil mengerutkan dahi dan mengangkat satu kaki depan, seperti bingung melihat makanan yang bukan ikan.
- **Animasi:** Hidung Kuro bergerak kecil, lalu muncul tanda silang merah kecil (`×`) di atas ikon berkas.
- **Dialog / Copywriting:**
  - **Judul:** *"Format berkas ini belum bisa dibaca."*
  - **Deskripsi:** *"Notula saat ini mendukung teks (.txt, .srt, .vtt) dan rekaman suara (.mp3, .wav, .m4a, .ogg, .webm)."*
  - **Tombol:** `Ganti berkas`

### `429 Too Many Requests` — Terlalu Cepat / Kena Batas Laju
- **Konsep Visual:** **Shiro** terengah-engah kipas-kipas pakai kertas notulen di samping kipas angin mini; **Kuro** menunjuk jam pasir.
- **Animasi:** Garis hembusan angin bergerak berulang, timer hitung mundur sederhana berjalan di tombol (`Tunggu 10 dtk...`).
- **Dialog / Copywriting:**
  - **Judul:** *"Pelan-pelan dulu ya, napas sebentar."*
  - **Deskripsi:** *"Terlalu banyak permintaan dalam waktu singkat. Tunggu beberapa detik lagi sebelum mencoba ulang."*
  - **Tombol:** `Coba lagi dalam 10 dtk` (otomatis aktif saat habis)

---

## 3. Daftar Status Error Server & Jaringan (5xx / Offline)

### `500 Internal Server Error` — Gangguan di Sisi Server
- **Konsep Visual:** **Shiro** dan **Kuro** memakai helm proyek kecil, memandangi kabel komik yang terputus dengan kepulan asap kartun kecil di belakang.
- **Animasi:** Kepulan asap putih naik perlahan dan memudar; bohlam kecil di atas mesin berkedip dua kali lalu mati.
- **Dialog / Copywriting:**
  - **Judul:** *"Aduh, ada yang kusut di belakang layar."*
  - **Deskripsi:** *"Ini bukan salahmu. Kami sedang merapikan masalahnya di server, coba muat ulang beberapa saat lagi."*
  - **Tombol:** `Muat ulang`

### `502 / 503 Service Unavailable` — Server Sedang Istirahat / Perawatan
- **Konsep Visual:** **Shiro** dan **Kuro** tidur melingkar pulas di atas bantal buku catatan dengan huruf `Zzz` melayang di atas kepala, dan papan kecil bertuliskan **`ISTIRAHAT SEBENTAR`**.
- **Animasi:** Dada kucing naik-turun lembut (`scaleY(1)` ↔ `1.04`) dan huruf `Zzz` melayang naik pelan.
- **Dialog / Copywriting:**
  - **Judul:** *"Notula sedang istirahat sebentar."*
  - **Deskripsi:** *"Server sedang perawatan atau terlalu sibuk. Silakan kembali dalam beberapa menit."*
  - **Tombol:** `Cek lagi sekarang`

### `504 Gateway Timeout` — Proses Terlalu Lama
- **Konsep Visual:** **Shiro** duduk manis menatap jam dinding yang jarumnya berputar cepat sambil menyangga dagu; **Kuro** ketiduran di dekat cangkir teh.
- **Animasi:** Jarum menit berputar stabil, mata Shiro mengikuti gerakan jarum.
- **Dialog / Copywriting:**
  - **Judul:** *"Menunggunya terlalu lama nih."*
  - **Deskripsi:** *"Server butuh waktu lebih lama dari biasanya untuk merespons. Coba ulangi prosesnya sebentar lagi."*
  - **Tombol:** `Ulangi proses`

### `Offline / Koneksi Terputus` — Tidak Ada Internet
- **Konsep Visual:** **Kuro** bermain dengan gulungan kabel Wi-Fi yang ujung colokannya terlepas, sementara **Shiro** memegang ikon sinyal Wi-Fi kosong.
- **Animasi:** Ujung kabel berayun ringan seperti bandul; indikator otomatis memeriksa saat koneksi kembali tersambung.
- **Dialog / Copywriting:**
  - **Judul:** *"Koneksi internetmu sepertinya terputus."*
  - **Deskripsi:** *"Periksa jaringan Wi-Fi atau data selulermu. Perubahan terakhir akan dicoba ulang saat koneksi kembali."*
  - **Tombol:** `Coba sambungkan lagi`

---

## 4. Bonus: Status Sukses & Kosong (*Empty States*)

| Status | Visual Shiro & Kuro | Animasi Singkat | Teks Utama |
| :--- | :--- | :--- | :--- |
| **Memproses / Ekstraksi (`202`)** | Shiro membaca obrolan pakai kacamata, Kuro mengetik cepat di mesin tik mini | Baris stabilo menyapu kertas secara berulang | *"Sedang memeras poin penting..."* |
| **Berhasil Disimpan (`200` / `201`)** | Shiro & Kuro tos (*high-five*) dengan stempel hijau `✓ DITERIMA` | Stempel `DITERIMA` memantul sekali | *"Beres! Semua sudah tersimpan rapi."* |
| **Belum Ada Tugas** | Shiro tidur santai di atas papan kosong, Kuro mengintip dari tepi papan | Ekor Shiro bergoyang pelan | *"Belum ada tugas di sini. Santai dulu atau tambah satu!"* |
| **Pencarian Kosong** | Shiro memegang kaca pembesar di atas tumpukan nol hasil | Kaca pembesar miring ke kiri-kanan | *"Tidak ketemu yang cocok. Coba kata kunci lain."* |

---

## 5. Saran Implementasi Teknis di React (`apps/web`)

1. **Simpan sebagai komponen SVG reusable:** Letakkan di `apps/web/src/components/ilustrasi/ResponStatus.tsx` dengan props sederhana seperti `status: 401 | 403 | 404 | 500 | ...`, `judul?`, `deskripsi?`, dan `aksi?`.
2. **Gunakan CSS variable tema (Light/Dark):** Ganti warna latar kartu dan bayangan dengan token Notula (`--surface`, `--border-strong`, `--highlight`) agar ilustrasi tetap tajam di mode gelap maupun terang.
3. **Pisahkan animasi ke `@media (prefers-reduced-motion: no-preference)`:** Dengan begitu, perangkat yang mengaktifkan mode hemat gerak tetap menampilkan ilustrasi statis yang jelas dan cepat dimuat.
4. **Satu komponen `KucingDasar` / `Shiro` & `Kuro`:** Kamu sudah punya aset dasar duduk `maskot-shiro.svg` dan `maskot-kuro.svg` — cukup tambahkan lapisan properti kecil (pistol mainan, kaca pembesar, helm proyek, jam pasir) agar ukuran bundle tetap ringan dan konsisten.