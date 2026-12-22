import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { KartuItemRingkas } from './KartuItemRingkas.js';

describe('KartuItemRingkas', () => {
  it('merender info item lengkap termasuk badge terlambat, PJ, dan tenggat', () => {
    render(
      <KartuItemRingkas
        displayCode="#NTL-010"
        kind="task"
        title="Siapkan bahan demo KP"
        assigneeName="Zidan"
        dueAt="2026-12-20T09:00:00.000Z"
        terlambat
        onBuka={vi.fn()}
      />,
    );

    expect(screen.getByText('#NTL-010')).toBeInTheDocument();
    expect(screen.getByText('Siapkan bahan demo KP')).toBeInTheDocument();
    expect(screen.getByText('Zidan')).toBeInTheDocument();
    expect(screen.getByText('2026-12-20')).toBeInTheDocument();
    expect(screen.getByText('Lewat Tenggat')).toBeInTheDocument();
  });

  it('memanggil onBuka saat area kartu atau judul diklik tanpa memicu dobel pada footer', () => {
    const onBuka = vi.fn();
    const onAksiFooter = vi.fn();

    render(
      <KartuItemRingkas
        displayCode="#NTL-011"
        kind="decision"
        title="Pilih stack produksi"
        terlambat={false}
        onBuka={onBuka}
        footer={
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAksiFooter();
            }}
          >
            Selesai
          </button>
        }
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Buka rincian #NTL-011' }));
    expect(onBuka).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Pilih stack produksi' }));
    expect(onBuka).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: 'Selesai' }));
    expect(onAksiFooter).toHaveBeenCalledTimes(1);
    expect(onBuka).toHaveBeenCalledTimes(2);
  });
});
