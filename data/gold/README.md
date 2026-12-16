# Panduan Pelabelan Korpus Notula

Dokumen ini mendefinisikan aturan pelabelan manual untuk **Set Pengembangan (`data/gold/dev/`)** dan **Set Uji Beku (`data/gold/heldout/`)** serta format kalimat latih `data/training/*.jsonl`. Seluruh percakapan di dalam korpus ini bersifat **fiktif** dan bebas dari data pribadi nyata maupun aset perusahaan mana pun.

## 1. Kategori Label Tingkat Kalimat (Untuk Klasifier & Evaluasi)

Setiap kalimat pada setiap segmen wajib diberi tepat satu label berikut:

1. **`task`**: Kalimat perintah langsung (*"Tolong cek tabel lampiran"*), komitmen kerja (*"Nanti aku yang kirim ke dosen"*, *"Biar aku kerjain malam ini"*), kewajiban (*"Bab 2 harus direvisi sebelum sidang"*), komitmen implisit yang jelas merujuk pekerjaan proyek (*"Oke, bagian slide nanti aku rapikan sore ini"*), atau ajakan relawan kerja (*"Siapa yang bisa ambil hasil cetak besok?"*).
2. **`decision`**: Kesepakatan, penetapan jadwal/opsi/desain, atau penentuan akhir (*"Disepakati pakai tema terang-gelap saja"*, *"Fix kita presentasi hari Jumat jam 14.00"*).
3. **`question`**: Pertanyaan terbuka atau konfirmasi yang masih membutuhkan kejelasan informasi (*"Kapan batas akhir unggah berkas LPJ?"*, *"Apakah ruangan seminar sudah dipesan?"*). *(Pengecualian: pertanyaan retoris/relawan tugas seperti `"Ada yang mau bantu cek lampiran?"` dilabel `task`.)*
4. **`done`**: Pernyataan bahwa pekerjaan sebelumnya telah selesai dikerjakan (*"Slide presentasi sudah aku kirim ke grup ya"*, *"Revisi bab 3 beres."*).
5. **`other`**: Basa-basi (*"Pagi semuanya"*, *"Makasih infonya kak"*), komentar situasional, candaan, maupun kalimat yang kebetulan mengandung kata mirip perintah tetapi **bukan** komitmen proyek (*"Jangan lupa istirahat ya teman-teman"*, *"Tolong sampaikan salamku ke ibu di rumah"*).
6. **`note`** *(dilaporkan terpisah dari 5 kelas klasifier)*: Informasi atau pengingat penting yang diawali penanda eksplisit (`catatan:`, `info:`, `nb:`, `fyi:`, `penting:`). Baris bertipe `note` tetap disimpan pada `data/training/*.jsonl` untuk evaluasi aturan eksplisit dan disaring sebelum pelatihan model klasifier multinomial 5 kelas.

## 2. Aturan Kasus Khusus

- **Komitmen Implisit:** Bila kalimat tanpa kata `"tolong"` tetap menyatakan rencana kerja konkret peserta proyek pada proyek aktif (mis. *"Slide metodologi biar aku bereskan sepulang kuliah"* atau *"Daftar alat nanti aku susun ulang di dokumen"*), beri label `task`. Sebaliknya, ucapan sopan santun atau doa tanpa aksi proyek diberi label `other`.
- **Tugas Ganda dalam Satu Segmen/Kalimat:** Pecah butir bernomor atau klausa independen jika masing-masing memiliki pekerjaan & PJ berbeda (mis. `"Dina cek desain, lalu Budi unggah laporannya"` → 2 item `task` dengan segmen bukti yang sama).
- **Tanggal Ambigu:**
  - `Jumat depan` → Jumat pada minggu kalender berikutnya (awal minggu = Senin); catat sebagai `due_precision: "date"`.
  - `"hari minggu"` / `"sabtu/minggu"` → hari Minggu; `"minggu depan"` tanpa nama hari → akhir minggu berikutnya (`approx`); `"minggu"` polos (`"kumpul minggu aja"`) → hari Minggu terdekat dengan catatan tetap menandai `needsCheck`.
  - Ungkapan terikat peristiwa (`"sebelum UTS"`, `"setelah rapat berikutnya"`) → tidak memaksakan tanggal ISO, gunakan `due: null`, `due_precision: "event"`.
- **Mode Tanpa Pembicara (`has_speakers: false`):** Pada transkrip audio tanpa diarisasi atau catatan rapat polos, tetap labeli item tugas/keputusan/pertanyaan secara lengkap, tetapi isi `assignee` **hanya** jika ada nama eksplisit/`@mention` di dalam kalimat (atau ke pemilik bila `single_speaker_owner: true`), selain itu isi `assignee: null`.

## 3. Kesepakatan Antar-Pelabel (Cohen's κ)

Jika dua pelabel memeriksa sampel tumpang tindih (minimal 100 kalimat lintas 3–4 percakapan), hitung **Cohen's κ** pada label kalimat (`task|decision|question|done|other|note`). Target kesepakatan awal `κ ≥ 0,75` sebelum pembekuan akhir label emas.

## 4. Aturan Ketat Set Uji Beku (`data/gold/heldout/`)

- **Dilarang keras** membuka, melatih, atau menyetel hiperparameter (`L2`, suhu kalibrasi, bobot gabungan `w1..w3`, maupun ambang) menggunakan berkas di `data/gold/heldout/` selama pengembangan aturan (T3) maupun klasifier (T4).
- Evaluasi rutin selama pengembangan wajib memakai **`npm run nlp:eval -- --split dev`**. Evaluasi `--split heldout` hanya dijalankan **satu kali** pada tahap evaluasi akhir (T8).
