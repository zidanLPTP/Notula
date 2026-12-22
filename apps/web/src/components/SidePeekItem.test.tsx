import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { SidePeekItem } from './SidePeekItem.js';

vi.mock('../hooks/useItem.js', () => ({
  useDetailItem: (id: string | null) =>
    id
      ? {
          isLoading: false,
          data: {
            item: {
              id,
              project_id: 'proj-1',
              display_code: '#NTL-007',
              kind: 'task',
              title: 'Rapikan dokumentasi deploy',
              description: 'Sinkronkan checklist staging.',
              assignee_person_id: null,
              assignee_name: 'Zidan',
              due_at: '2026-12-25T09:00:00.000Z',
              work_state: 'todo',
              review_state: 'confirmed',
              confidence: 0.9,
              needs_check: false,
              possibly_answered: false,
              created_at: '2026-12-20T09:00:00.000Z',
              updated_at: '2026-12-20T09:00:00.000Z',
            },
            mentions: [],
            merged_children: [],
            events: [
              {
                id: 'ev-1',
                item_id: id,
                type: 'created',
                actor_label: 'Zidan',
                payload: {},
                created_at: '2026-12-20T09:00:00.000Z',
              },
            ],
            proposals: [],
          },
        }
      : { isLoading: false, data: undefined },
  useSuntingItem: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useGabungItem: () => ({ mutateAsync: vi.fn(), isPending: false }),
  usePisahItem: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('../hooks/useProposal.js', () => ({
  useTerimaProposal: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAbaikanProposal: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe('SidePeekItem', () => {
  it('tidak merender dialog saat itemId bernilai null', () => {
    render(
      <MemoryRouter>
        <SidePeekItem
          itemId={null}
          projectId="proj-1"
          daftarItemProyek={[]}
          daftarOrang={[]}
          onTutup={vi.fn()}
          onNotifikasi={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('merender dialog native open dan menutup via Escape serta klik backdrop', () => {
    const onTutup = vi.fn();
    render(
      <MemoryRouter>
        <SidePeekItem
          itemId="item-1"
          projectId="proj-1"
          daftarItemProyek={[]}
          daftarOrang={[]}
          onTutup={onTutup}
          onNotifikasi={vi.fn()}
        />
      </MemoryRouter>,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog).toHaveAttribute('open');
    expect(screen.getByText('#NTL-007')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onTutup).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Tutup panel rincian' }));
    expect(onTutup).toHaveBeenCalledTimes(2);
  });
});
