export type FormatTerdeteksi =
  | 'chat_timestamp'
  | 'transcript_timestamp'
  | 'plain_dialog'
  | 'free_text';

export interface SegmenTerurai {
  idx: number;
  speaker_label: string | null;
  is_phone_label: boolean;
  ts: string | null;
  start_ms: number | null;
  end_ms: number | null;
  text: string;
  offset_start: number;
  offset_end: number;
}

export interface SegmenTranskripMasukan {
  start_ms: number;
  end_ms: number;
  speaker_label?: string | null;
  text: string;
}

export interface MasukanUraiSumber {
  rawText: string;
  type: 'text' | 'audio';
  tz?: string;
  occurredAt?: string | null;
  singleSpeakerOwner?: boolean;
  preparsedSegments?: SegmenTranskripMasukan[];
  maxBytes?: number;
  maxLines?: number;
}

export interface HasilUraiSumber {
  detected_format: FormatTerdeteksi;
  has_speakers: boolean;
  single_speaker_owner: boolean;
  participants: string[];
  filtered_system_count: number;
  line_count: number;
  segments: SegmenTerurai[];
}

export type KodeGalatUrai =
  | 'TEKS_KOSONG'
  | 'UKURAN_MELEBIHI_BATAS'
  | 'BARIS_MELEBIHI_BATAS';

export class GalatUraiSumber extends Error {
  readonly kode: KodeGalatUrai;

  constructor(kode: KodeGalatUrai, pesan: string) {
    super(pesan);
    this.kode = kode;
  }
}
