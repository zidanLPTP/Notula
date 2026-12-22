import { skemaKeluaranLapis1, type KeluaranLapis1 } from '@notula/shared';
import { validasiBaseUrlLlm } from '../infra/validasi-ssrf.js';
import { hapusSlashAkhir } from '../infra/url.js';

export interface PermintaanLapis1 {
  baseUrl: string;
  model: string;
  apiKey?: string | null;
  allowLocalLlmUrl: boolean;
  cuplikan: string;
  projectContext?: string;
  peserta: string[];
  anchorIso: string;
}

export interface HasilAdapterLapis1 {
  keluaran: KeluaranLapis1;
  tokensIn: number;
  tokensOut: number;
}

export type FetchLlmFn = typeof fetch;

export async function panggilAdapterOpenAiCompatible(
  req: PermintaanLapis1,
  fetchFn: FetchLlmFn = fetch,
): Promise<HasilAdapterLapis1> {
  // Validasi anti-SSRF tepat sebelum panggilan HTTP keluar.
  const urlValid = await validasiBaseUrlLlm(req.baseUrl, req.allowLocalLlmUrl);
  const endpoint = `${hapusSlashAkhir(urlValid.toString())}/chat/completions`;

  const sistem = [
    'Kamu asisten ekstraksi notulen rapat Bahasa Indonesia.',
    'Jawab HANYA JSON valid sesuai skema:',
    '{"is_actionable":boolean,"kind":"task|decision|question|note|other","title":string,"assignee_name":string|null,"due_text":string|null,"confidence":number}',
    'assignee_name wajib diambil dari daftar peserta jika disebut, atau null. due_text tetap teks mentah.',
  ].join(' ');

  const pengguna = JSON.stringify({
    cuplikan: req.cuplikan,
    konteks_proyek: req.projectContext ?? '',
    peserta: req.peserta,
    tanggal_acuan: req.anchorIso,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (req.apiKey) {
      headers.Authorization = `Bearer ${req.apiKey}`;
    }

    const res = await fetchFn(endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: req.model,
        temperature: 0,
        messages: [
          { role: 'system', content: sistem },
          { role: 'user', content: pengguna },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} dari layanan pemeriksaan lanjutan.`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    const teksKeluaran = data.choices?.[0]?.message?.content ?? '';
    const jsonBersih = teksKeluaran
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    const parsed = skemaKeluaranLapis1.parse(JSON.parse(jsonBersih));
    return {
      keluaran: parsed,
      tokensIn: data.usage?.prompt_tokens ?? Math.ceil(pengguna.length / 4),
      tokensOut: data.usage?.completion_tokens ?? Math.ceil(jsonBersih.length / 4),
    };
  } finally {
    clearTimeout(timeout);
  }
}
