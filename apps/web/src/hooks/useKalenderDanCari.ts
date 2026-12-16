import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  EventKalenderDto,
  HasilCariGlobalDto,
  ItemDto,
  ProyekDto,
  SumberDto,
} from '@notula/shared';
import { panggilApi } from '../lib/klien-api.js';

export function useKalender(opsi: { from?: string; to?: string; project_id?: string }) {
  const params = new URLSearchParams();
  if (opsi.from) params.set('from', opsi.from);
  if (opsi.to) params.set('to', opsi.to);
  if (opsi.project_id) params.set('project_id', opsi.project_id);
  const qs = params.toString();

  return useQuery({
    queryKey: ['calendar', opsi],
    queryFn: async () => {
      const res = await panggilApi<{ events: EventKalenderDto[] }>(
        `/api/v1/calendar${qs ? `?${qs}` : ''}`,
      );
      return res.events;
    },
  });
}

export function useCariGlobal(q: string) {
  const bersih = q.trim();
  return useQuery({
    queryKey: ['search', bersih],
    queryFn: () => panggilApi<HasilCariGlobalDto>(`/api/v1/search?q=${encodeURIComponent(bersih)}`),
    enabled: bersih.length >= 2,
  });
}

export function usePrefetchProyek() {
  const queryClient = useQueryClient();
  return useCallback(
    (projectId: string) => {
      void queryClient.prefetchQuery({
        queryKey: ['proyek', 'detail', projectId],
        queryFn: async () => {
          const res = await panggilApi<{ project: ProyekDto }>(`/api/v1/projects/${projectId}`);
          return res.project;
        },
        staleTime: 20_000,
      });
      void queryClient.prefetchQuery({
        queryKey: ['sumber', 'daftar', projectId],
        queryFn: async () => {
          const res = await panggilApi<{ sources: SumberDto[] }>(
            `/api/v1/projects/${projectId}/sources`,
          );
          return res.sources;
        },
        staleTime: 20_000,
      });
      void queryClient.prefetchQuery({
        queryKey: ['items', { project_id: projectId, review_state: 'draft' }],
        queryFn: async () => {
          const res = await panggilApi<{ items: ItemDto[] }>(
            `/api/v1/items?project_id=${projectId}&review_state=draft`,
          );
          return res.items;
        },
        staleTime: 15_000,
      });
    },
    [queryClient],
  );
}
