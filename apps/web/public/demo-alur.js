/* global window, document, performance, requestAnimationFrame, URLSearchParams */
(() => {
      // =========================================================
      // KONFIGURASI TIMELINE 4 BABAK (TOTAL 14.4 DETIK @ 1x)
      // =========================================================
      const TOTAL_DURASI = 14400; // ms
      const BATAS_BABAK = [0, 2800, 6200, 9600];
      const URL_BABAK = [
        'notula.app/login',
        'notula.app/projects/new',
        'notula.app/projects/seminar-kp/sources/new',
        'notula.app/projects/seminar-kp/review'
      ];
      const LABEL_BABAK = [
        '01 · Masuk ke ruang kerja',
        '02 · Buat proyek baru',
        '03 · Tarik & lepas catatan',
        '04 · Voila! Periksa & terima'
      ];
      const TEKS_PROYEK = 'Kepanitiaan Seminar KP';

      // Elemen DOM
      const panggung = document.getElementById('panggung');
      const kursorEl = document.getElementById('kursorKartun');
      const gelombangEl = document.getElementById('gelombangKlik');
      const urlBar = document.getElementById('urlBar');
      const labelLangkah = document.getElementById('labelLangkah');
      const pilBabak = [...document.querySelectorAll('.pil-babak')];
      const babakEls = [0, 1, 2, 3].map((i) => document.getElementById(`babak${i}`));

      const btnMasuk = document.getElementById('btnMasuk');
      const inputNamaProyek = document.getElementById('inputNamaProyek');
      const teksKetik = document.getElementById('teksKetik');
      const kursorKetik = document.getElementById('kursorKetik');
      const warnaLaut = document.getElementById('warnaLaut');
      const keycapEnter = document.getElementById('keycapEnter');
      const dropzone = document.getElementById('dropzone');
      const dropzoneTeks = document.getElementById('dropzoneTeks');
      const dropzoneSub = document.getElementById('dropzoneSub');
      const berkasSeret = document.getElementById('berkasSeret');
      const wadahProgres = document.getElementById('wadahProgres');
      const isiProgres = document.getElementById('isiProgres');
      const persenProgres = document.getElementById('persenProgres');
      const lencanaVoila = document.getElementById('lencanaVoila');
      const btnTerima = document.getElementById('btnTerima');
      const stempelDiterima = document.getElementById('stempelDiterima');

      const btnPutarJeda = document.getElementById('btnPutarJeda');
      const btnUlangi = document.getElementById('btnUlangi');
      const btnModeRekam = document.getElementById('btnModeRekam');
      const tombolKecepatan = [...document.querySelectorAll('[data-kecepatan]')];

      // State pemutaran
      let waktuMs = 0;
      let sedangBerjalan = true;
      let kecepatan = 1;
      let frameTerakhir = performance.now();
      let babakAktif = -1;
      let klikTerpicu = { masuk: false, input: false, terima: false };

      // Helper interpolasi halus (easeInOutCubic)
      const clamp01 = (v) => Math.max(0, Math.min(1, v));
      const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      const lerp = (a, b, t) => a + (b - a) * ease(clamp01(t));

      // Ambil titik tengah elemen relatif terhadap panggung
      function pusatRelatif(el) {
        const pr = panggung.getBoundingClientRect();
        const er = el.getBoundingClientRect();
        return {
          x: er.left - pr.left + er.width / 2,
          y: er.top - pr.top + er.height / 2
        };
      }

      function setKursor(x, y, klik = false) {
        kursorEl.style.transform = `translate(${x}px, ${y}px)`;
        kursorEl.classList.toggle('klik', klik);
      }

      function picuGelombang(x, y) {
        gelombangEl.style.left = `${x}px`;
        gelombangEl.style.top = `${y}px`;
        gelombangEl.classList.remove('aktif');
        void gelombangEl.offsetWidth;
        gelombangEl.classList.add('aktif');
      }

      function resetKlik() {
        klikTerpicu = { masuk: false, input: false, terima: false };
      }

      function setBabak(idx) {
        if (babakAktif === idx) return;
        babakAktif = idx;
        babakEls.forEach((el, i) => el.classList.toggle('aktif', i === idx));
        pilBabak.forEach((el, i) => el.classList.toggle('aktif', i === idx));
        urlBar.textContent = URL_BABAK[idx];
        labelLangkah.textContent = LABEL_BABAK[idx];
      }

      // =========================================================
      // RENDER FRAME BERDASARKAN WAKTU (DETERMINISTIK & HALUS)
      // =========================================================
      function render(t) {
        const pr = panggung.getBoundingClientRect();
        const W = pr.width;
        const H = pr.height;

        // Reset elemen dinamis lintas babak
        berkasSeret.style.opacity = '0';

        // -------------------------------------------------------
        // BABAK 1: MASUK (0 - 2800 ms)
        // -------------------------------------------------------
        if (t < 2800) {
          setBabak(0);
          const target = pusatRelatif(btnMasuk);
          const awalX = W * 0.82;
          const awalY = H * 0.85;

          const pGerak = (t - 400) / 1000;
          const cx = lerp(awalX, target.x, pGerak);
          const cy = lerp(awalY, target.y, pGerak);
          const sedangKlik = t >= 1550 && t <= 1850;

          setKursor(cx, cy, sedangKlik);
          btnMasuk.classList.toggle('ditekan', sedangKlik);

          if (t >= 1550 && !klikTerpicu.masuk) {
            klikTerpicu.masuk = true;
            picuGelombang(target.x, target.y);
          }
          return;
        }

        // -------------------------------------------------------
        // BABAK 2: BUAT PROYEK + ENTER (2800 - 6200 ms)
        // -------------------------------------------------------
        if (t < 6200) {
          setBabak(1);
          const dt = t - 2800; // 0 .. 3400
          const posInput = pusatRelatif(inputNamaProyek);

          // Kursor bergerak ke kolom Nama Proyek lalu klik
          const cx = lerp(W * 0.72, posInput.x - 40, dt / 550);
          const cy = lerp(H * 0.78, posInput.y, dt / 550);
          const klikInput = dt >= 550 && dt <= 720;
          setKursor(cx, cy, klikInput);

          if (dt >= 550 && !klikTerpicu.input) {
            klikTerpicu.input = true;
            picuGelombang(posInput.x - 40, posInput.y);
          }

          // Mengetik otomatis per huruf (700 .. 2050 ms)
          const fokus = dt >= 550;
          inputNamaProyek.classList.toggle('fokus', fokus);
          kursorKetik.style.display = fokus && dt < 2400 ? 'inline-block' : 'none';
          const pKetik = clamp01((dt - 700) / 1300);
          const jumlahHuruf = Math.floor(pKetik * TEKS_PROYEK.length);
          teksKetik.textContent = TEKS_PROYEK.slice(0, jumlahHuruf);

          // Pil warna terpilih & Keycap Enter memantul
          warnaLaut.classList.toggle('terpilih', dt >= 2100);
          keycapEnter.classList.toggle('tampil', dt >= 2300);
          keycapEnter.classList.toggle('ditekan', dt >= 2650 && dt <= 2950);
          return;
        }

        // -------------------------------------------------------
        // BABAK 3: TARIK & LEPAS FILE .TXT (6200 - 9600 ms)
        // -------------------------------------------------------
        if (t < 9600) {
          setBabak(2);
          const dt = t - 6200; // 0 .. 3400
          const posDrop = pusatRelatif(dropzone);
          const mulaiX = W * 0.88;
          const mulaiY = H * 0.36;

          if (dt < 1450) {
            // Seret berkas masuk ke dropzone
            const pSeret = (dt - 200) / 1150;
            const bx = lerp(mulaiX, posDrop.x, pSeret);
            const by = lerp(mulaiY, posDrop.y, pSeret);
            berkasSeret.style.opacity = dt >= 100 ? '1' : '0';
            berkasSeret.style.left = `${bx}px`;
            berkasSeret.style.top = `${by}px`;
            setKursor(bx + 18, by + 12, dt >= 200);
            dropzone.classList.toggle('sorot', pSeret > 0.55);
            dropzone.classList.remove('terisi');
            dropzoneTeks.textContent = 'Tarik berkas catatan (.txt) ke sini';
            dropzoneSub.textContent = 'Format percakapan dikenali otomatis di balik layar';
            wadahProgres.classList.remove('tampil');
          } else {
            // Berkas dilepas -> progres menyusun catatan
            setKursor(posDrop.x + 65, posDrop.y + 45, false);
            dropzone.classList.remove('sorot');
            dropzone.classList.add('terisi');
            dropzoneTeks.textContent = 'Percakapan-Tim.txt siap diproses';
            dropzoneSub.textContent = '2 segmen percakapan berhasil dibaca';
            wadahProgres.classList.add('tampil');

            const pProg = clamp01((dt - 1550) / 1450);
            const pct = Math.round(ease(pProg) * 100);
            isiProgres.style.width = `${pct}%`;
            persenProgres.textContent = `${pct}%`;
          }
          return;
        }

        // -------------------------------------------------------
        // BABAK 4: VOILA! & STEMPEL DITERIMA (9600 - 14400 ms)
        // -------------------------------------------------------
        setBabak(3);
        const dt = t - 9600; // 0 .. 4800
        lencanaVoila.classList.toggle('tampil', dt >= 220);

        const posTerima = pusatRelatif(btnTerima);
        const cx = lerp(W * 0.58, posTerima.x, (dt - 700) / 900);
        const cy = lerp(H * 0.48, posTerima.y, (dt - 700) / 900);
        const sedangKlik = dt >= 1750 && dt <= 1980;
        setKursor(cx, cy, sedangKlik);

        btnTerima.classList.toggle('ditekan', sedangKlik);
        if (dt >= 1750 && !klikTerpicu.terima) {
          klikTerpicu.terima = true;
          picuGelombang(posTerima.x, posTerima.y);
        }

        const sudahDiterima = dt >= 1950;
        btnTerima.classList.toggle('sembunyi', sudahDiterima);
        stempelDiterima.classList.toggle('banting', sudahDiterima);
      }

      // Loop utama requestAnimationFrame
      function loop(sekarang) {
        const delta = Math.min(sekarang - frameTerakhir, 64);
        frameTerakhir = sekarang;

        if (sedangBerjalan) {
          waktuMs += delta * kecepatan;
          if (waktuMs >= TOTAL_DURASI) {
            waktuMs = waktuMs % TOTAL_DURASI;
            resetKlik();
          }
        }
        render(waktuMs);
        requestAnimationFrame(loop);
      }

      // =========================================================
      // KONTROL INTERAKTIF & PINTASAN KEYBOARD
      // =========================================================
      function togglePutar() {
        sedangBerjalan = !sedangBerjalan;
        btnPutarJeda.textContent = sedangBerjalan ? '⏸ Jeda (Space)' : '▶ Putar (Space)';
      }

      function lompatKeBabak(idx) {
        waktuMs = BATAS_BABAK[idx];
        resetKlik();
        render(waktuMs);
      }

      btnPutarJeda.addEventListener('click', togglePutar);
      btnUlangi.addEventListener('click', () => lompatKeBabak(0));

      pilBabak.forEach((btn) => {
        btn.addEventListener('click', () => lompatKeBabak(Number(btn.dataset.babak)));
      });

      tombolKecepatan.forEach((btn) => {
        btn.addEventListener('click', () => {
          kecepatan = Number(btn.dataset.kecepatan);
          tombolKecepatan.forEach((b) => b.classList.toggle('aktif', b === btn));
        });
      });

      btnModeRekam.addEventListener('click', () => {
        document.body.classList.add('mode-rekam');
        lompatKeBabak(0);
        if (!sedangBerjalan) togglePutar();
      });

      window.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
          e.preventDefault();
          togglePutar();
        } else if (e.key.toLowerCase() === 'r') {
          lompatKeBabak(0);
        } else if (e.key === 'Escape') {
          document.body.classList.remove('mode-rekam');
        }
      });

      // Baca parameter URL (?mode=bersih atau ?mode=rekam)
      const paramsUrl = new URLSearchParams(window.location.search);
      const modeParam = paramsUrl.get('mode');
      if (modeParam === 'bersih') {
        document.body.classList.add('mode-bersih');
      } else if (modeParam === 'rekam') {
        document.body.classList.add('mode-rekam');
      }

      // Hormati preferensi reduced-motion agar ramah aksesibilitas
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        sedangBerjalan = false;
        waktuMs = 12200; // Tampilkan adegan Voila! Diterima secara statis
      }

      // Terima perintah pindah babak dari halaman induk (iframe postMessage)
      window.addEventListener('message', (ev) => {
        if (ev.origin !== window.location.origin) return;
        const data = ev.data;
        if (data && data.type === 'notula-demo-babak' && typeof data.babak === 'number') {
          const idx = Math.max(0, Math.min(3, data.babak));
          lompatKeBabak(idx);
          sedangBerjalan = true;
        }
      });

      // Mulai animasi
      requestAnimationFrame(loop);
    })();
