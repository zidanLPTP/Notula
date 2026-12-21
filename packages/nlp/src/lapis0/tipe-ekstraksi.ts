import type { ItemKind } from '@notula/shared';
import type { AturanBahasaId } from '../aturan/muat-aturan.js';
import type { ModelKlasifier } from '../klasifier/tipe-klasifier.js';

export type AlasanPj =
  'mention' | 'name' | 'candidate_name' | 'commit' | 'owner_voice_note' | 'ack';

export interface OrangKonteks {
  id: string;
  displayName: string;
  aliases?: string[];
}

export interface KonteksProyekNlp {
  name?: string;
  category?: string;
  focusSummary?: string;
  startDate?: string | null;
  endDate?: string | null;
}

export interface KonteksEkstraksi {
  people: OrangKonteks[];
  ownerName?: string;
  tz?: string;
  occurredAt?: string | null;
  anchorFallbackIso?: string;
  projectContext?: KonteksProyekNlp;
  aturan?: AturanBahasaId;
  mode?: 'rules_only' | 'hybrid';
  model?: ModelKlasifier | null;
}

export interface PenanggungJawabHasil {
  personId?: string;
  name: string;
  reason: AlasanPj;
}

export interface HasilResolusiPj {
  assignee?: PenanggungJawabHasil;
  needsCheck: boolean;
  reasonNote?: string;
}

export interface BuktiEkstraksi {
  segmentIdx: number;
  start: number;
  end: number;
  quote: string;
}

export interface ItemEkstraksi {
  kind: ItemKind;
  title: string;
  description?: string;
  assignee?: PenanggungJawabHasil;
  assigneeNote?: string;
  due?: {
    iso: string;
    approx: boolean;
    raw: string;
    resolved: boolean;
  };
  confidence: number;
  needsCheck: boolean;
  possiblyAnswered?: boolean;
  supersededBySegmentIdx?: number;
  tier: 'rules' | 'classifier';
  evidence: BuktiEkstraksi[];
  triggers: string[];
}

export interface UsulanStatusEkstraksi {
  type: 'done' | 'postpone' | 'drop';
  targetHint: string;
  newDue?: string;
  evidence: BuktiEkstraksi[];
}

export interface ExtractResult {
  items: ItemEkstraksi[];
  statusProposals: UsulanStatusEkstraksi[];
  stats: {
    segments: number;
    candidates: number;
    llmCalls: number;
    ms: number;
  };
}
