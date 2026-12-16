export interface HasilWer {
  wer: number;
  sub: number;
  del: number;
  ins: number;
  jumlahKataRef: number;
}

function tokenisasiKataWer(teks: string): string[] {
  return teks
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Menghitung Word Error Rate (WER) deterministik tingkat kata: (S + D + I) / N_ref.
 */
export function hitungWer(referensi: string, hipotesis: string): HasilWer {
  const ref = tokenisasiKataWer(referensi);
  const hip = tokenisasiKataWer(hipotesis);
  const n = ref.length;
  const m = hip.length;

  if (n === 0) {
    return {
      wer: m === 0 ? 0 : 1,
      sub: 0,
      del: 0,
      ins: m,
      jumlahKataRef: 0,
    };
  }

  const dp: Array<Array<{ cost: number; sub: number; del: number; ins: number }>> = Array.from(
    { length: n + 1 },
    () => Array.from({ length: m + 1 }, () => ({ cost: 0, sub: 0, del: 0, ins: 0 })),
  );

  for (let i = 1; i <= n; i += 1) {
    dp[i]![0] = { cost: i, sub: 0, del: i, ins: 0 };
  }
  for (let j = 1; j <= m; j += 1) {
    dp[0]![j] = { cost: j, sub: 0, del: 0, ins: j };
  }

  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      if (ref[i - 1] === hip[j - 1]) {
        dp[i]![j] = { ...dp[i - 1]![j - 1]! };
        continue;
      }
      const opsiSub = dp[i - 1]![j - 1]!;
      const opsiDel = dp[i - 1]![j]!;
      const opsiIns = dp[i]![j - 1]!;

      if (opsiSub.cost <= opsiDel.cost && opsiSub.cost <= opsiIns.cost) {
        dp[i]![j] = {
          cost: opsiSub.cost + 1,
          sub: opsiSub.sub + 1,
          del: opsiSub.del,
          ins: opsiSub.ins,
        };
      } else if (opsiDel.cost <= opsiIns.cost) {
        dp[i]![j] = {
          cost: opsiDel.cost + 1,
          sub: opsiDel.sub,
          del: opsiDel.del + 1,
          ins: opsiDel.ins,
        };
      } else {
        dp[i]![j] = {
          cost: opsiIns.cost + 1,
          sub: opsiIns.sub,
          del: opsiIns.del,
          ins: opsiIns.ins + 1,
        };
      }
    }
  }

  const akhir = dp[n]![m]!;
  return {
    wer: Number((akhir.cost / n).toFixed(4)),
    sub: akhir.sub,
    del: akhir.del,
    ins: akhir.ins,
    jumlahKataRef: n,
  };
}
