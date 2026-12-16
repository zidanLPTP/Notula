import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  DetailItemDto,
  FilterItemQuery,
  ItemDto,
  MasukanAksiMassalItem,
  MasukanBuatItemManual,
  MasukanSuntingItem,
} from '@notula/shared';
import { panggilApi } from '../lib/klien-api.js';

function buatQueryString(filter: FilterItemQuery): string {
  const params = new URLSearchParams();
  if (filter.project_id) params.set('project_id', filter.project_id);
  if (filter.source_id) params.set('source_id', filter.source_id);
  if (filter.review_state) params.set('review_state', filter.review_state);
  if (filter.work_state) params.set('work_state', filter.work_state);
  if (filter.kind) params.set('kind', filter.kind);
  if (filter.assignee) params.set('assignee', filter.assignee);
  if (filter.due_before) params.set('due_before', filter.due_before);
  if (filter.q) params.set('q', filter.q);
  const str = params.toString();
  return str ? `?${str}` : '';
}

export function useDaftarItem(filter: FilterItemQuery) {
  return useQuery({
    queryKey: ['items', filter],
    queryFn: async () => {
      const res = await panggilApi<{ items: ItemDto[] }>(`/api/v1/items${buatQueryString(filter)}`);
      return res.items;
    },
    enabled: Boolean(filter.project_id || filter.q),
  });
}

export function useDetailItem(itemId?: string | null) {
  return useQuery({
    queryKey: ['item-detail', itemId],
    queryFn: () => panggilApi<DetailItemDto>(`/api/v1/items/${itemId}`),
    enabled: Boolean(itemId),
  });
}

export function useBuatItemManual() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (masukan: MasukanBuatItemManual) =>
      panggilApi<DetailItemDto>('/api/v1/items', {
        method: 'POST',
        body: masukan,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['items'] });
    },
  });
}

export function useSuntingItem(opsi?: { onGalatRollback?: (pesan: string) => void }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: MasukanSuntingItem }) =>
      panggilApi<DetailItemDto>(`/api/v1/items/${id}`, {
        method: 'PATCH',
        body: data,
      }),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: ['items'] });
      await queryClient.cancelQueries({ queryKey: ['item-detail', id] });

      const snapshotLists = queryClient.getQueriesData<{ items?: ItemDto[] } | ItemDto[]>({
        queryKey: ['items'],
      });
      const snapshotDetail = queryClient.getQueryData<DetailItemDto>(['item-detail', id]);

      queryClient.setQueriesData<ItemDto[]>({ queryKey: ['items'] }, (lama) => {
        if (!Array.isArray(lama)) return lama;
        return lama.map((item) => {
          if (item.id !== id) return item;
          return {
            ...item,
            ...(data.title !== undefined ? { title: data.title } : {}),
            ...(data.description !== undefined ? { description: data.description } : {}),
            ...(data.kind !== undefined ? { kind: data.kind } : {}),
            ...(data.work_state !== undefined ? { work_state: data.work_state } : {}),
            ...(data.review_state !== undefined ? { review_state: data.review_state } : {}),
            ...(data.due_at !== undefined ? { due_at: data.due_at } : {}),
            ...(data.assignee_person_id !== undefined
              ? { assignee_person_id: data.assignee_person_id }
              : {}),
            ...(data.assignee_name !== undefined ? { assignee_name: data.assignee_name } : {}),
          };
        });
      });

      if (snapshotDetail) {
        queryClient.setQueryData<DetailItemDto>(['item-detail', id], {
          ...snapshotDetail,
          item: {
            ...snapshotDetail.item,
            ...(data.title !== undefined ? { title: data.title } : {}),
            ...(data.description !== undefined ? { description: data.description } : {}),
            ...(data.kind !== undefined ? { kind: data.kind } : {}),
            ...(data.work_state !== undefined ? { work_state: data.work_state } : {}),
            ...(data.review_state !== undefined ? { review_state: data.review_state } : {}),
            ...(data.due_at !== undefined ? { due_at: data.due_at } : {}),
          },
        });
      }

      return { snapshotLists, snapshotDetail, id };
    },
    onError: (err, _vars, ctx) => {
      if (ctx) {
        for (const [key, data] of ctx.snapshotLists) {
          queryClient.setQueryData(key, data);
        }
        if (ctx.snapshotDetail) {
          queryClient.setQueryData(['item-detail', ctx.id], ctx.snapshotDetail);
        }
      }
      const pesan = err instanceof Error ? err.message : 'Gagal menyimpan perubahan item.';
      opsi?.onGalatRollback?.(pesan);
    },
    onSettled: (_data, _err, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['item-detail', vars.id] });
      void queryClient.invalidateQueries({ queryKey: ['people'] });
    },
  });
}

export function useAksiMassalItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (masukan: MasukanAksiMassalItem) =>
      panggilApi<{ items: ItemDto[] }>('/api/v1/items/bulk', {
        method: 'POST',
        body: masukan,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['people'] });
    },
  });
}

export function useGabungItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      sourceItemId,
      targetItemId,
      overrides,
    }: {
      sourceItemId: string;
      targetItemId: string;
      overrides?: import('@notula/shared').OverridesGabungDto;
    }) =>
      panggilApi<DetailItemDto>(`/api/v1/items/${sourceItemId}/merge`, {
        method: 'POST',
        body: { target_item_id: targetItemId, ...(overrides ? { overrides } : {}) },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['item-detail'] });
    },
  });
}

export function usePisahItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) =>
      panggilApi<DetailItemDto>(`/api/v1/items/${itemId}/unmerge`, {
        method: 'POST',
        body: {},
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['item-detail'] });
    },
  });
}
