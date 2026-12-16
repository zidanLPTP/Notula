import type { WorkState } from '@notula/shared';

export const LABEL_STATUS_KERJA: Record<WorkState, string> = {
  todo: 'Perlu dikerjakan',
  doing: 'Dikerjakan',
  done: 'Selesai',
  dropped: 'Dihentikan',
};

const BULAN_SINGKAT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agt',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatTenggatSnapshot(dueAt: string | null | undefined): string | null {
  if (!dueAt) return null;
  const d = new Date(dueAt);
  if (Number.isNaN(d.getTime())) return dueAt;
  return `${d.getDate()} ${BULAN_SINGKAT[d.getMonth()] ?? ''} ${d.getFullYear()}`.trim();
}
