import { describe, expect, it } from 'vitest';
import type { EventItemDto } from '@notula/shared';
import { formatKalimatRiwayat } from './format-riwayat.js';

function buatEvent(
  type: EventItemDto['type'],
  actor_label: string,
  payload: Record<string, unknown>,
): EventItemDto {
  return {
    id: 'ev-1',
    item_id: 'item-1',
    type,
    actor_label,
    payload,
    created_at: '2026-12-16T10:00:00.000Z',
  };
}

describe('formatKalimatRiwayat', () => {
  it('memformat aktivitas tamu kucing pada perubahan status secara manusiawi', () => {
    const teks = formatKalimatRiwayat(
      buatEvent('status_changed', 'Kucing Gendut', {
        from_work: 'todo',
        to_work: 'doing',
        from_label: 'Perlu dikerjakan',
        to_label: 'Dikerjakan',
      }),
    );
    expect(teks).toBe('Kucing Gendut mengubah status dari Perlu dikerjakan menjadi Dikerjakan.');
  });

  it('memformat perubahan tenggat dan penggabungan bukti dengan kode tampilan', () => {
    expect(
      formatKalimatRiwayat(
        buatEvent('due_changed', 'Zidan', { due_display: '25 Des 2026' }),
      ),
    ).toBe('Zidan mengubah tenggat menjadi 25 Des 2026.');

    expect(
      formatKalimatRiwayat(
        buatEvent('merged', 'Zidan', { merged_display_code: '#NTL-009' }),
      ),
    ).toBe('Zidan menggabungkan bukti dari #NTL-009 ke item ini.');
  });

  it('memberikan fallback aman tanpa undefined atau UUID saat payload lama kosong', () => {
    const eventLama = [
      buatEvent('created', 'Mpus Bulu', {}),
      buatEvent('status_changed', 'Mpus Bulu', {}),
      buatEvent('due_changed', 'Mpus Bulu', {}),
      buatEvent('merged', 'Mpus Bulu', {}),
      buatEvent('unmerged', 'Mpus Bulu', {}),
      buatEvent('edited', 'Mpus Bulu', { assignee_person_id: '550e8400-e29b-41d4-a716-446655440000' }),
    ];

    for (const ev of eventLama) {
      const hasil = formatKalimatRiwayat(ev);
      expect(hasil).not.toContain('undefined');
      expect(hasil).not.toContain('550e8400');
      expect(hasil.startsWith('Mpus Bulu ')).toBe(true);
    }
  });
});
