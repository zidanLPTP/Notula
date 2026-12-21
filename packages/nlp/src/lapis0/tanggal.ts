import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';
import { konversiLokalKeIsoUtc } from '../pengurai/urai-waktu.js';

export interface OpsiTanggal {
  anchorIso: string;
  tz?: string;
  projectStartDate?: string | null;
  projectEndDate?: string | null;
  aturan?: AturanBahasaId;
}

export interface HasilTanggal {
  resolved: boolean;
  iso?: string;
  date?: string; // YYYY-MM-DD (waktu lokal acuan)
  time?: string; // HH:mm
  approx: boolean;
  confidence: number;
  needsCheck: boolean;
  raw: string;
  span: { start: number; end: number };
}

interface KalenderLokal {
  tahun: number;
  bulan: number;
  hari: number;
  jam: number;
  menit: number;
  hariMingguIso: number; // 1=Senin .. 7=Minggu
}

const RE_HARI_DALAM_MINGGU =
  /\b(hari\s+)?(senin|selasa|rabu|kamis|jum'at|jumat|sabtu|minggu|ahad)(?:\s+(?:(?:minggu|pekan)\s+)?(ini|depan|besok|lalu))?\b/i;

const RE_PENANDA_TANGGAL_TEGAS_SEBELUM =
  /\b(?:tgl\.?|tanggal|deadline|jatuh\s+tempo|paling\s+(?:lambat|telat)|batas(?:\s+waktu)?|maksimal)\s*$/i;

const RE_PENANDA_MASA_LALU =
  /\b(?:kemarin|tadi\s+(?:pagi|siang|sore|malam|malem)|semalam|(?:minggu|pekan|bulan|tahun)\s+lalu|(?:\d+|se|dua|tiga|empat)\s*(?:hari|minggu|pekan|bulan)\s+terakhir)\b/i;

const RE_MINGGU_KE_BULAN =
  /\b(?:minggu|pekan)\s+(?:ke-?[1-5]|pertama|kedua|ketiga|keempat)\s+(?:januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|january|february|march|may|june|july|august|october|december)\b/i;

const RE_RENTANG_TANGGAL_BULAN =
  /\b(\d{1,2})\s*(?:-|s\.?d\.?|sampai(?:\s+dengan)?|hingga)\s*(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|jun|jul|agu|agt|sep|sept|okt|nov|des|january|february|march|may|june|july|august|october|december)(?:\s+(\d{4}))?\b/i;

const CACHE_PEMFORMAT_LOKAL = new Map<string, Intl.DateTimeFormat>();
const CACHE_RE_BULAN = new WeakMap<AturanBahasaId, RegExp>();

const OFFSET_TETAP_ZONA_MENIT: Record<string, number> = {
  'Asia/Jakarta': 7 * 60,
  'Asia/Pontianak': 7 * 60,
  'Asia/Makassar': 8 * 60,
  'Asia/Ujung_Pandang': 8 * 60,
  'Asia/Jayapura': 9 * 60,
  UTC: 0,
  'Etc/UTC': 0,
};

const BULAN_INGGRIS_MAP: Record<string, number> = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
};

const RE_BULAN_INGGRIS = new RegExp(
  `\\b(\\d{1,2})\\s+(${Object.keys(BULAN_INGGRIS_MAP).join('|')})(?:\\s+(\\d{4}))?\\b`,
  'i',
);

function ambilRegexBulan(aturan: AturanBahasaId): RegExp {
  let re = CACHE_RE_BULAN.get(aturan);
  if (!re) {
    const daftarBulanRegex = Object.keys(aturan.bulan_id).join('|');
    re = new RegExp(`\\b(\\d{1,2})\\s+(${daftarBulanRegex})(?:\\s+(\\d{4}))?\\b`, 'i');
    CACHE_RE_BULAN.set(aturan, re);
  }
  return re;
}

function ambilPemformatLokal(tz: string): Intl.DateTimeFormat {
  let fmt = CACHE_PEMFORMAT_LOKAL.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hour12: false,
    });
    CACHE_PEMFORMAT_LOKAL.set(tz, fmt);
  }
  return fmt;
}

function uraikanKalenderLokal(anchorIso: string, tz: string): KalenderLokal {
  const waktu = new Date(anchorIso);
  const msAman = Number.isNaN(waktu.getTime()) ? Date.UTC(2026, 11, 14, 2, 0, 0) : waktu.getTime();
  const offsetTetap = OFFSET_TETAP_ZONA_MENIT[tz];
  if (offsetTetap !== undefined) {
    const dt = new Date(msAman + offsetTetap * 60_000);
    const jsDay = dt.getUTCDay();
    return {
      tahun: dt.getUTCFullYear(),
      bulan: dt.getUTCMonth() + 1,
      hari: dt.getUTCDate(),
      jam: dt.getUTCHours(),
      menit: dt.getUTCMinutes(),
      hariMingguIso: jsDay === 0 ? 7 : jsDay,
    };
  }
  try {
    const fmt = ambilPemformatLokal(tz);
    const parts = fmt.formatToParts(new Date(msAman));
    const map = new Map<string, string>();
    for (const p of parts) {
      if (p.type !== 'literal') map.set(p.type, p.value);
    }
    const tahun = Number(map.get('year') ?? 2026);
    const bulan = Number(map.get('month') ?? 1);
    const hari = Number(map.get('day') ?? 1);
    const jamRaw = Number(map.get('hour') ?? 9);
    const jam = jamRaw === 24 ? 0 : jamRaw;
    const menit = Number(map.get('minute') ?? 0);
    const wd = (map.get('weekday') ?? 'Mon').slice(0, 3).toLowerCase();
    const petaHari: Record<string, number> = {
      mon: 1,
      tue: 2,
      wed: 3,
      thu: 4,
      fri: 5,
      sat: 6,
      sun: 7,
    };
    return { tahun, bulan, hari, jam, menit, hariMingguIso: petaHari[wd] ?? 1 };
  } catch {
    return { tahun: 2026, bulan: 12, hari: 14, jam: 9, menit: 0, hariMingguIso: 1 };
  }
}

function tambahHariKalender(
  kalender: Pick<KalenderLokal, 'tahun' | 'bulan' | 'hari'>,
  jumlahHari: number,
): { tahun: number; bulan: number; hari: number; hariMingguIso: number } {
  const dt = new Date(Date.UTC(kalender.tahun, kalender.bulan - 1, kalender.hari + jumlahHari));
  const jsDay = dt.getUTCDay();
  return {
    tahun: dt.getUTCFullYear(),
    bulan: dt.getUTCMonth() + 1,
    hari: dt.getUTCDate(),
    hariMingguIso: jsDay === 0 ? 7 : jsDay,
  };
}

function jumlahHariDalamBulan(tahun: number, bulan: number): number {
  return new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();
}

function formatYmd(tahun: number, bulan: number, hari: number): string {
  return `${String(tahun).padStart(4, '0')}-${String(bulan).padStart(2, '0')}-${String(hari).padStart(2, '0')}`;
}

function hitungSelisihHariYmd(ymdA: string, ymdB: string): number {
  const [ya, ma, da] = ymdA.split('-').map(Number);
  const [yb, mb, db] = ymdB.split('-').map(Number);
  if (!ya || !ma || !da || !yb || !mb || !db) return 0;
  const msA = Date.UTC(ya, ma - 1, da);
  const msB = Date.UTC(yb, mb - 1, db);
  return Math.round((msA - msB) / 86_400_000);
}

interface EkstrakJam {
  jam: number;
  menit: number;
  approx: boolean;
  ambiguJam12Malam: boolean;
  rawJam: string;
  start: number;
  end: number;
}

function ekstrakJam(teks: string, aturan: AturanBahasaId): EkstrakJam | null {
  // 0. Idiom "setengah X" ("setengah 3 sore" = 14:30, "setengah 9 pagi" = 08:30)
  const mSetengah =
    /\b(?:(?:jam|pukul|pkl\.?)\s+)?setengah\s+(\d{1,2})(?:\s*(pagi|siang|sore|malam|malem))?(?:\s*(?:wib|wita|wit))?\b/i.exec(
      teks,
    );
  if (mSetengah && mSetengah.index !== undefined) {
    let jamTarget = Number(mSetengah[1]);
    const bagian = mSetengah[2]?.toLowerCase();
    if (jamTarget >= 1 && jamTarget <= 24) {
      if (jamTarget === 12 && (bagian === 'malam' || bagian === 'malem')) {
        jamTarget = 0;
      } else if (
        (bagian === 'sore' || bagian === 'malam' || bagian === 'malem') &&
        jamTarget >= 1 &&
        jamTarget <= 11
      ) {
        jamTarget += 12;
      } else if (bagian === 'siang' && jamTarget >= 1 && jamTarget <= 10) {
        jamTarget += 12;
      } else if (bagian === 'pagi' && jamTarget === 12) {
        jamTarget = 0;
      }
      const jamHasil = (jamTarget + 23) % 24;
      return {
        jam: jamHasil,
        menit: 30,
        approx: false,
        ambiguJam12Malam: false,
        rawJam: mSetengah[0],
        start: mSetengah.index,
        end: mSetengah.index + mSetengah[0].length,
      };
    }
  }

  // 1. "jam 3 sore", "pukul 15.00", "jam 10:30", "jam 12 malam", "pkl 08.00 WIB"
  const mJam =
    /\b(?:jam|pukul|pkl\.?)\s*(\d{1,2})(?:[.:](\d{2}))?(?:\s*(pagi|siang|sore|malam|malem))?(?:\s*(?:wib|wita|wit))?\b/i.exec(
      teks,
    );

  if (mJam && mJam.index !== undefined) {
    let jam = Number(mJam[1]);
    const menit = mJam[2] ? Number(mJam[2]) : 0;
    const bagian = mJam[3]?.toLowerCase();

    if (jam >= 0 && jam <= 23 && menit >= 0 && menit <= 59) {
      let ambiguJam12Malam = false;
      if (jam === 12 && (bagian === 'malam' || bagian === 'malem')) {
        jam = 0;
        ambiguJam12Malam = true;
      } else if (
        (bagian === 'sore' || bagian === 'malam' || bagian === 'malem') &&
        jam >= 1 &&
        jam <= 11
      ) {
        jam += 12;
      } else if (bagian === 'siang' && jam >= 1 && jam <= 10) {
        jam += 12;
      } else if (bagian === 'pagi' && jam === 12) {
        jam = 0;
      }

      return {
        jam,
        menit,
        approx: ambiguJam12Malam,
        ambiguJam12Malam,
        rawJam: mJam[0],
        start: mJam.index,
        end: mJam.index + mJam[0].length,
      };
    }
  }

  // 2. Bagian hari ("nanti malam", "pagi ini", "besok pagi", atau berdiri bersama konteks tanggal) + idiom EN ("EOD", "after lunch")
  const mEod = /\b(?:eod|end\s+of\s+day)\b/i.exec(teks);
  if (mEod && mEod.index !== undefined) {
    return {
      jam: 17,
      menit: 0,
      approx: true,
      ambiguJam12Malam: false,
      rawJam: mEod[0],
      start: mEod.index,
      end: mEod.index + mEod[0].length,
    };
  }
  const mLunch = /\b(?:after|abis|habis|setelah)\s+(?:lunch|makan\s+siang)\b/i.exec(teks);
  if (mLunch && mLunch.index !== undefined) {
    return {
      jam: 13,
      menit: 0,
      approx: true,
      ambiguJam12Malam: false,
      rawJam: mLunch[0],
      start: mLunch.index,
      end: mLunch.index + mLunch[0].length,
    };
  }
  const mBagian = /\b(?:nanti\s+)?(pagi|siang|sore|malam|malem)(?:\s+ini)?\b/i.exec(teks);
  if (mBagian && mBagian.index !== undefined) {
    const kunci = mBagian[1]!.toLowerCase();
    const jamDefault = aturan.bagian_hari[kunci];
    if (jamDefault !== undefined) {
      return {
        jam: jamDefault,
        menit: 0,
        approx: true,
        ambiguJam12Malam: false,
        rawJam: mBagian[0],
        start: mBagian.index,
        end: mBagian.index + mBagian[0].length,
      };
    }
  }

  return null;
}

function cekDiluarRentangProyek(
  ymd: string,
  startDate?: string | null,
  endDate?: string | null,
): boolean {
  if (startDate && hitungSelisihHariYmd(startDate, ymd) > 14) return true;
  if (endDate && hitungSelisihHariYmd(ymd, endDate) > 14) return true;
  return false;
}

/**
 * Menyelesaikan ungkapan tanggal & jam Bahasa Indonesia secara deterministik
 * relatif terhadap waktu acuan pesan (`anchorIso`), bukan waktu sistem.
 */
export function resolveDates(teksAsli: string, opsi: OpsiTanggal): HasilTanggal | null {
  const aturan = opsi.aturan ?? ATURAN_ID;
  const tz = opsi.tz ?? 'Asia/Jakarta';
  const acuan = uraikanKalenderLokal(opsi.anchorIso, tz);
  const teksKecil = teksAsli.toLowerCase();

  let targetTanggal: { tahun: number; bulan: number; hari: number } | null = null;
  let defaultJam = 9;
  let defaultMenit = 0;
  let hasExplicitDefaultTime = false;
  let approx = false;
  let confidence = 0.92;
  let needsCheck = false;
  let rawTanggal = '';
  let spanTanggal = { start: 0, end: 0 };

  const setHasilTanggal = (
    tgl: { tahun: number; bulan: number; hari: number },
    raw: string,
    start: number,
    end: number,
    opts?: {
      approx?: boolean;
      confidence?: number;
      needsCheck?: boolean;
      jam?: number;
      menit?: number;
    },
  ) => {
    targetTanggal = tgl;
    rawTanggal = raw;
    spanTanggal = { start, end };
    if (opts?.approx !== undefined) approx = opts.approx;
    if (opts?.confidence !== undefined) confidence = opts.confidence;
    if (opts?.needsCheck !== undefined) needsCheck = opts.needsCheck;
    if (opts?.jam !== undefined) {
      defaultJam = opts.jam;
      defaultMenit = opts.menit ?? 0;
      hasExplicitDefaultTime = true;
    }
  };

  // 0. Guard durasi lampau ("dua minggu terakhir", "tahun lalu") & "minggu kedua Januari" yang ambigu
  const mMingguBulan = RE_MINGGU_KE_BULAN.exec(teksAsli);
  if (mMingguBulan && mMingguBulan.index !== undefined) {
    return {
      resolved: false,
      approx: true,
      confidence: 0.45,
      needsCheck: true,
      raw: mMingguBulan[0],
      span: { start: mMingguBulan.index, end: mMingguBulan.index + mMingguBulan[0].length },
    };
  }
  if (
    /\b(?:\d+|se|dua|tiga|empat)\s*(?:hari|minggu|pekan|bulan)\s+terakhir\b/i.test(teksAsli) &&
    !/\b(?:sebelum|paling\s+lambat|deadline|besok|lusa|tanggal|tgl)\b/i.test(teksAsli)
  ) {
    return null;
  }

  // 0b. Rentang tanggal "4-15 Jan 2027" atau "4 sampai 15 Januari 2027" -> simpan tanggal tutup (Y) dengan needsCheck
  const mRentang = RE_RENTANG_TANGGAL_BULAN.exec(teksAsli);
  if (mRentang && mRentang.index !== undefined) {
    const d1 = Number(mRentang[1]);
    const d2 = Number(mRentang[2]);
    const kunciBulan = mRentang[3]!.toLowerCase();
    const m = aturan.bulan_id[kunciBulan] ?? BULAN_INGGRIS_MAP[kunciBulan];
    let y = mRentang[4] ? Number(mRentang[4]) : acuan.tahun;
    if (m && d2 >= d1 && d2 <= jumlahHariDalamBulan(y, m)) {
      if (!mRentang[4] && formatYmd(y, m, d2) < formatYmd(acuan.tahun, acuan.bulan, acuan.hari)) {
        y += 1;
      }
      setHasilTanggal(
        { tahun: y, bulan: m, hari: d2 },
        mRentang[0],
        mRentang.index,
        mRentang.index + mRentang[0].length,
        { approx: d2 !== d1, confidence: d2 !== d1 ? 0.72 : 0.94, needsCheck: d2 !== d1 },
      );
    }
  }

  // 1. Tanggal mutlak numerik penuh: 20-12-2026 atau 20/12/2026 atau 20/12
  // Untuk pola X-Y bertanda hubung tanpa tahun, hanya terima bila didahului penanda tanggal tegas (tgl, tanggal, deadline, dll.)
  // agar rentang angka seperti "Bab 1-3", "lomba 1-4", "RT 02-03" tidak pernah terbaca sebagai tanggal.
  const reNumerik = /\b(\d{1,2})([/-])(\d{1,2})(?:[/-](\d{2,4}))?\b/g;
  if (!targetTanggal) for (const mNumerik of teksAsli.matchAll(reNumerik)) {
    if (mNumerik.index === undefined) continue;
    const pemisah = mNumerik[2]!;
    if (!mNumerik[4] && pemisah === '-') {
      const sebelum = teksAsli.slice(Math.max(0, mNumerik.index - 28), mNumerik.index);
      if (!RE_PENANDA_TANGGAL_TEGAS_SEBELUM.test(sebelum)) {
        continue;
      }
    }

    const d = Number(mNumerik[1]);
    const m = Number(mNumerik[3]);
    let y = acuan.tahun;
    if (mNumerik[4]) {
      const yNum = Number(mNumerik[4]);
      y = mNumerik[4].length === 2 ? 2000 + yNum : yNum;
    }
    if (m >= 1 && m <= 12 && d >= 1 && d <= jumlahHariDalamBulan(y, m)) {
      if (!mNumerik[4]) {
        const kandidatYmd = formatYmd(y, m, d);
        const acuanYmd = formatYmd(acuan.tahun, acuan.bulan, acuan.hari);
        if (kandidatYmd < acuanYmd) {
          y += 1;
        }
      }
      if (d <= jumlahHariDalamBulan(y, m)) {
        setHasilTanggal(
          { tahun: y, bulan: m, hari: d },
          mNumerik[0],
          mNumerik.index,
          mNumerik.index + mNumerik[0].length,
          {
            confidence: 0.96,
          },
        );
        break;
      }
    }
  }

  // 2. Tanggal dengan nama bulan Indonesia: "20 Desember 2026" atau "20 Des" (plus fallback ejaan Inggris dari ASR)
  if (!targetTanggal) {
    const reBulan = ambilRegexBulan(aturan);
    const mBulan = reBulan.exec(teksAsli) ?? RE_BULAN_INGGRIS.exec(teksAsli);
    if (mBulan && mBulan.index !== undefined) {
      const d = Number(mBulan[1]);
      const kunciBulan = mBulan[2]!.toLowerCase();
      const m = aturan.bulan_id[kunciBulan] ?? BULAN_INGGRIS_MAP[kunciBulan];
      let y = mBulan[3] ? Number(mBulan[3]) : acuan.tahun;
      if (m) {
        if (!mBulan[3]) {
          const acuanYmd = formatYmd(acuan.tahun, acuan.bulan, acuan.hari);
          const kandidatYmd = formatYmd(y, m, Math.min(d, jumlahHariDalamBulan(y, m)));
          if (kandidatYmd < acuanYmd) {
            y += 1;
          }
        }
        if (d >= 1 && d <= jumlahHariDalamBulan(y, m)) {
          setHasilTanggal(
            { tahun: y, bulan: m, hari: d },
            mBulan[0],
            mBulan.index,
            mBulan.index + mBulan[0].length,
            {
              confidence: 0.96,
            },
          );
        }
      }
    }
  }

  // 2b. Guard typo ASR tanggal desimal ("tanggal 2.1", "tgl 1.5") agar tidak terbaca sebagai tanggal 2 bulan acuan
  if (!targetTanggal) {
    const mDesimal = /\b(?:tgl\.?|tanggal)\s+(\d{1,2}\.\d{1,2})\b/i.exec(teksAsli);
    if (mDesimal && mDesimal.index !== undefined) {
      return {
        resolved: false,
        approx: true,
        confidence: 0.4,
        needsCheck: true,
        raw: mDesimal[0],
        span: { start: mDesimal.index, end: mDesimal.index + mDesimal[0].length },
      };
    }
  }

  // 3. "tgl 20" / "tanggal 20"
  if (!targetTanggal) {
    const mTgl = /\b(?:tgl\.?|tanggal)\s+(\d{1,2})\b/i.exec(teksAsli);
    if (mTgl && mTgl.index !== undefined) {
      const d = Number(mTgl[1]);
      if (d >= 1 && d <= 31) {
        let y = acuan.tahun;
        let m = acuan.bulan;
        // Cari bulan terdekat yang membuat tanggal tsb >= acuan dan valid di kalender
        for (let langkah = 0; langkah < 12; langkah += 1) {
          const maxHari = jumlahHariDalamBulan(y, m);
          const acuanYmd = formatYmd(acuan.tahun, acuan.bulan, acuan.hari);
          if (d <= maxHari && formatYmd(y, m, d) >= acuanYmd) {
            setHasilTanggal(
              { tahun: y, bulan: m, hari: d },
              mTgl[0],
              mTgl.index,
              mTgl.index + mTgl[0].length,
              {
                confidence: 0.88,
              },
            );
            break;
          }
          m += 1;
          if (m > 12) {
            m = 1;
            y += 1;
          }
        }
      }
    }
  }

  // 4. Selisih relatif: "3 hari lagi", "2 minggu lagi", "sebulan lagi"
  if (!targetTanggal) {
    const mSelisih = /\b(\d{1,3}|se)\s*(hari|minggu|pekan|bulan)\s+lagi\b/i.exec(teksAsli);
    if (mSelisih && mSelisih.index !== undefined) {
      const angka = mSelisih[1]!.toLowerCase() === 'se' ? 1 : Number(mSelisih[1]);
      const satuan = mSelisih[2]!.toLowerCase();
      if (angka >= 1 && angka <= 365) {
        if (satuan === 'hari') {
          setHasilTanggal(
            tambahHariKalender(acuan, angka),
            mSelisih[0],
            mSelisih.index,
            mSelisih.index + mSelisih[0].length,
            {
              confidence: 0.92,
            },
          );
        } else if (satuan === 'minggu' || satuan === 'pekan') {
          setHasilTanggal(
            tambahHariKalender(acuan, angka * 7),
            mSelisih[0],
            mSelisih.index,
            mSelisih.index + mSelisih[0].length,
            {
              approx: true,
              confidence: 0.82,
            },
          );
        } else if (satuan === 'bulan') {
          const totalBulan = acuan.bulan - 1 + angka;
          const yBaru = acuan.tahun + Math.floor(totalBulan / 12);
          const mBaru = (totalBulan % 12) + 1;
          const hBaru = Math.min(acuan.hari, jumlahHariDalamBulan(yBaru, mBaru));
          setHasilTanggal(
            { tahun: yBaru, bulan: mBaru, hari: hBaru },
            mSelisih[0],
            mSelisih.index,
            mSelisih.index + mSelisih[0].length,
            {
              approx: true,
              confidence: 0.8,
            },
          );
        }
      }
    }
  }

  // 5. Frasa bulan terstruktur ("akhir bulan ini", "awal bulan depan", "akhir bulan", "awal bulan", "bulan depan")
  if (!targetTanggal) {
    const mBulanRelatif =
      /\b(?:(akhir|awal)\s+bulan(?:\s+(ini|depan))?|bulan\s+depan)\b/i.exec(teksAsli);
    if (mBulanRelatif && mBulanRelatif.index !== undefined) {
      const posisi = mBulanRelatif[1]?.toLowerCase();
      const pengubah = mBulanRelatif[2]?.toLowerCase();
      const mNext = acuan.bulan === 12 ? 1 : acuan.bulan + 1;
      const yNext = acuan.bulan === 12 ? acuan.tahun + 1 : acuan.tahun;

      if (posisi === 'akhir') {
        const yTarget = pengubah === 'depan' ? yNext : acuan.tahun;
        const mTarget = pengubah === 'depan' ? mNext : acuan.bulan;
        const hariAkhir = jumlahHariDalamBulan(yTarget, mTarget);
        setHasilTanggal(
          { tahun: yTarget, bulan: mTarget, hari: hariAkhir },
          mBulanRelatif[0],
          mBulanRelatif.index,
          mBulanRelatif.index + mBulanRelatif[0].length,
          { approx: true, confidence: 0.85 },
        );
      } else if (posisi === 'awal') {
        const useBulanIni = pengubah === 'ini';
        const yTarget = useBulanIni ? acuan.tahun : yNext;
        const mTarget = useBulanIni ? acuan.bulan : mNext;
        setHasilTanggal(
          { tahun: yTarget, bulan: mTarget, hari: 1 },
          mBulanRelatif[0],
          mBulanRelatif.index,
          mBulanRelatif.index + mBulanRelatif[0].length,
          { approx: true, confidence: 0.82 },
        );
      } else {
        const hariTarget = Math.min(acuan.hari, jumlahHariDalamBulan(yNext, mNext));
        setHasilTanggal(
          { tahun: yNext, bulan: mNext, hari: hariTarget },
          mBulanRelatif[0],
          mBulanRelatif.index,
          mBulanRelatif.index + mBulanRelatif[0].length,
          { approx: true, confidence: 0.8 },
        );
      }
    }
  }

  // 6. Hari relatif masa kini/depan: "besok lusa", "hari ini", "besok", "lusa" (tolak "kemarin" sebagai due_at)
  if (!targetTanggal) {
    const mRel = /\b(besok\s+lusa|hari\s+ini|besok|lusa)\b/i.exec(teksAsli);
    if (mRel && mRel.index !== undefined) {
      const frasa = mRel[1]!.toLowerCase().replace(/\s+/g, ' ');
      let delta = 0;
      let perkiraan = false;
      if (frasa === 'besok') delta = 1;
      else if (frasa === 'lusa') delta = 2;
      else if (frasa === 'besok lusa') {
        delta = 2;
        perkiraan = true;
      }
      setHasilTanggal(
        tambahHariKalender(acuan, delta),
        mRel[0],
        mRel.index,
        mRel.index + mRel[0].length,
        { approx: perkiraan, confidence: perkiraan ? 0.8 : 0.94 },
      );
    }
  }

  // 7. Frasa satuan pekan vs Hari Minggu kontekstual
  // Lewati bila didahului nama hari spesifik (mis. "Selasa minggu depan") agar ditangani langkah 8.
  if (!targetTanggal) {
    const mHariSpesifik = RE_HARI_DALAM_MINGGU.exec(teksAsli);
    const didahuluiNamaHari = Boolean(
      mHariSpesifik && mHariSpesifik[2]?.toLowerCase() !== 'minggu' && mHariSpesifik[3],
    );
    const mPekan =
      /\b(akhir\s+minggu|awal\s+minggu|pekan\s+(ini|depan)|(hari\s+)?minggu\s+(ini|depan))\b/i.exec(
        teksAsli,
      );
    const adalahHariMingguPekan = Boolean(mPekan?.[3]);
    if (mPekan && mPekan.index !== undefined && !adalahHariMingguPekan && !didahuluiNamaHari) {
      const frasa = mPekan[0].toLowerCase().replace(/\s+/g, ' ');
      if (frasa === 'minggu ini' || frasa === 'pekan ini' || frasa === 'akhir minggu') {
        const sisaKeMinggu = 7 - acuan.hariMingguIso;
        setHasilTanggal(
          tambahHariKalender(acuan, sisaKeMinggu),
          mPekan[0],
          mPekan.index,
          mPekan.index + mPekan[0].length,
          { approx: true, confidence: 0.78, needsCheck: true, jam: 23, menit: 59 },
        );
      } else if (frasa === 'minggu depan' || frasa === 'pekan depan') {
        const keMingguDepan = 7 - acuan.hariMingguIso + 7;
        setHasilTanggal(
          tambahHariKalender(acuan, keMingguDepan),
          mPekan[0],
          mPekan.index,
          mPekan.index + mPekan[0].length,
          { approx: true, confidence: 0.75, jam: 23, menit: 59 },
        );
      } else if (frasa === 'awal minggu') {
        const keSeninDepan = 8 - acuan.hariMingguIso;
        setHasilTanggal(
          tambahHariKalender(acuan, keSeninDepan),
          mPekan[0],
          mPekan.index,
          mPekan.index + mPekan[0].length,
          { approx: true, confidence: 0.78 },
        );
      }
    }
  }

  // 8. Hari dalam minggu ("Jumat", "Jumat ini", "Jumat depan", "hari minggu", "hari minggu depan", "minggu sore", "kumpul minggu aja")
  if (!targetTanggal) {
    const mHari = RE_HARI_DALAM_MINGGU.exec(teksAsli);
    if (mHari && mHari.index !== undefined) {
      const adaKataHari = Boolean(mHari[1]);
      const namaHari = mHari[2]!.toLowerCase();
      const pengubah = mHari[3]?.toLowerCase();
      const targetHariIso = aturan.hari_id[namaHari];

      if (targetHariIso && pengubah !== 'lalu') {
        let delta = 0;
        let conf = 0.9;
        let butuhCek = false;
        let perkiraan = false;

        if (pengubah === 'depan') {
          // Hari tersebut pada minggu kalender berikutnya (awal minggu Senin)
          delta = 7 - acuan.hariMingguIso + targetHariIso;
          conf = 0.72;
        } else if (pengubah === 'ini') {
          delta = targetHariIso - acuan.hariMingguIso;
          if (delta < 0) {
            perkiraan = true;
            conf = 0.48;
            butuhCek = true;
          }
        } else if (pengubah === 'besok') {
          delta = targetHariIso - acuan.hariMingguIso;
          if (delta <= 0) delta += 7;
        } else {
          delta = targetHariIso - acuan.hariMingguIso;
          if (delta < 0) {
            delta += 7;
          } else if (delta === 0) {
            const adaHariIni = /\b(hari\s+ini|nanti)\b/i.test(teksAsli);
            if (!adaHariIni) delta = 7;
          }

          if (namaHari === 'minggu' && !adaKataHari) {
            // Cek konteks tambahan: sabtu/minggu, minggu pagi/siang/sore/malam
            const setelah = teksKecil.slice(mHari.index + mHari[0].length);
            const sebelum = teksKecil.slice(Math.max(0, mHari.index - 16), mHari.index);
            const pasanganHari = /(sabtu|senin)\s*[/-]\s*$/i.test(sebelum);
            const diikutiBagianHari = /^\s+(pagi|siang|sore|malam|malem)\b/i.test(setelah);
            if (!pasanganHari && !diikutiBagianHari) {
              // "minggu" polos konteks jadwal -> hari Minggu terdekat, tandai needsCheck = true
              butuhCek = true;
              conf = 0.65;
            }
          }
        }

        setHasilTanggal(
          tambahHariKalender(acuan, delta),
          mHari[0],
          mHari.index,
          mHari.index + mHari[0].length,
          { approx: perkiraan, confidence: conf, needsCheck: butuhCek },
        );
      }
    }
  }

  const infoJam = ekstrakJam(teksAsli, aturan);

  // 9. Ungkapan terikat peristiwa ("sebelum UTS", "setelah rapat berikutnya") bila tidak ada tanggal teresolusi
  if (!targetTanggal && !infoJam) {
    for (const ungkapan of aturan.ungkapan_peristiwa) {
      const idx = teksKecil.indexOf(ungkapan);
      if (idx >= 0) {
        return {
          resolved: false,
          approx: true,
          confidence: 0.4,
          needsCheck: true,
          raw: teksAsli.slice(idx, idx + ungkapan.length),
          span: { start: idx, end: idx + ungkapan.length },
        };
      }
    }
    return null;
  }

  // 10. Jika hanya ada waktu/jam (mis. "nanti malam", "jam 10", "jam 12 malam")
  // Tolak bila kalimat hanya menyebut penanda masa lalu ("kemarin sore", "tadi pagi", "semalam", "minggu lalu", "bulan lalu").
  if (!targetTanggal && infoJam) {
    if (RE_PENANDA_MASA_LALU.test(teksAsli)) {
      return null;
    }
    const tglDasar = infoJam.ambiguJam12Malam
      ? tambahHariKalender(acuan, 1)
      : { tahun: acuan.tahun, bulan: acuan.bulan, hari: acuan.hari };
    targetTanggal = tglDasar;
    rawTanggal = infoJam.rawJam;
    spanTanggal = { start: infoJam.start, end: infoJam.end };
    approx = infoJam.approx;
    needsCheck = infoJam.ambiguJam12Malam;
    confidence = infoJam.ambiguJam12Malam ? 0.6 : infoJam.approx ? 0.78 : 0.88;
  } else if (targetTanggal && infoJam?.ambiguJam12Malam) {
    targetTanggal = tambahHariKalender(targetTanggal, 1);
    approx = true;
    needsCheck = true;
    confidence = Math.min(confidence, 0.65);
  }

  if (!targetTanggal) return null;

  const jamFinal = infoJam ? infoJam.jam : defaultJam;
  const menitFinal = infoJam ? infoJam.menit : defaultMenit;
  const isoUtc = konversiLokalKeIsoUtc({
    tahun: targetTanggal.tahun,
    bulan: targetTanggal.bulan,
    hari: targetTanggal.hari,
    jam: jamFinal,
    menit: menitFinal,
    detik: 0,
    tz,
  });

  if (!isoUtc) return null;

  const ymd = formatYmd(targetTanggal.tahun, targetTanggal.bulan, targetTanggal.hari);
  if (acuan.tahun - targetTanggal.tahun > 2) {
    needsCheck = true;
    confidence = Math.min(confidence, 0.5);
  }
  const diluarProyek = cekDiluarRentangProyek(ymd, opsi.projectStartDate, opsi.projectEndDate);
  if (diluarProyek) {
    needsCheck = true;
    confidence = Math.min(confidence, 0.55);
  }

  const timeString =
    infoJam || hasExplicitDefaultTime
      ? `${String(jamFinal).padStart(2, '0')}:${String(menitFinal).padStart(2, '0')}`
      : undefined;

  const rawGabung =
    infoJam && infoJam.rawJam !== rawTanggal
      ? `${rawTanggal} ${infoJam.rawJam}`.trim()
      : rawTanggal;

  const spanGabung = infoJam
    ? {
        start: Math.min(spanTanggal.start, infoJam.start),
        end: Math.max(spanTanggal.end, infoJam.end),
      }
    : spanTanggal;

  return {
    resolved: true,
    iso: isoUtc,
    date: ymd,
    ...(timeString ? { time: timeString } : {}),
    approx: infoJam ? approx || infoJam.approx : approx,
    confidence: Number(confidence.toFixed(2)),
    needsCheck,
    raw: rawGabung,
    span: spanGabung,
  };
}
