import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventKalenderDto } from '@notula/shared';
import { GridKalender, hitungPosisiKartuKalender } from './GridKalender.js';

function buatEventContoh(override?: Partial<EventKalenderDto>): EventKalenderDto {
  const kini = new Date();
  const y = kini.getFullYear();
  const m = String(kini.getMonth() + 1).padStart(2, '0');
  const d = String(kini.getDate()).padStart(2, '0');
  return {
    id: 'item-1',
    project_id: 'proj-1',
    project_name: 'Laporan Kerja Praktek',
    project_color: 'laut',
    display_number: 1,
    display_code: '#NTL-001',
    kind: 'task',
    title: 'Menyelesaikan revisi tabel lampiran laporan akhir sebelum bimbingan',
    work_state: 'todo',
    assignee_name: 'Dito',
    due_at: `${y}-${m}-${d}T09:00:00.000Z`,
    due_raw: 'besok jam 16',
    ...override,
  };
}

describe('GridKalender kartu info hover & posisi tepi', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('membalik posisi ke kiri di tepi kanan dan ke atas di tepi bawah', () => {
    const posKanan = hitungPosisiKartuKalender(
      { left: 1120, right: 1260, top: 100, bottom: 130 },
      1280,
      800,
    );
    expect(posKanan.left).toBe(1260 - 264);
    expect(posKanan.diAtas).toBe(false);

    const posBawah = hitungPosisiKartuKalender(
      { left: 200, right: 340, top: 720, bottom: 750 },
      1280,
      800,
    );
    expect(posBawah.diAtas).toBe(true);
    expect(posBawah.top).toBeLessThan(720);
  });

  it('menampilkan kartu info kustom tanpa atribut title, menutup saat Escape/leave/click, dan mengabaikan touch', () => {
    const onKlik = vi.fn();
    const ev = buatEventContoh();
    render(<GridKalender events={[ev]} onKlikEvent={onKlik} />);

    const badge = screen.getByRole('button', { name: new RegExp(ev.title.slice(0, 20)) });
    expect(badge).not.toHaveAttribute('title');

    // Touch (pointer: coarse) tidak memicu hover card lengket
    const matchMediaAsli = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(pointer: coarse)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    fireEvent.pointerEnter(badge, { pointerType: 'touch' });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    window.matchMedia = matchMediaAsli;

    // Mouse hover memicu kartu setelah jeda ~160ms
    fireEvent.pointerEnter(badge, { pointerType: 'mouse' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(170);
    });
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('Laporan Kerja Praktek');
    expect(tooltip).toHaveTextContent(ev.title);
    expect(tooltip).toHaveTextContent('Tugas');
    expect(tooltip).toHaveTextContent('Dito');

    // Escape langsung menutup
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    // Hover lagi lalu klik -> tutup & panggil onKlikEvent
    fireEvent.pointerEnter(badge, { pointerType: 'mouse' });
    act(() => {
      vi.advanceTimersByTime(170);
    });
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.click(badge);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    expect(onKlik).toHaveBeenCalledWith('item-1');
  });
});
