import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  DetailSumberDto,
  MasukanBuatSumber,
  ResponBuatSumberDto,
  SumberDto,
} from '@notula/shared';
import { panggilApi } from '../lib/klien-api.js';

export function kunciDaftarSumber(projectId: string) {
  return ['sumber', 'daftar', projectId] as const;
}

export function kunciDetailSumber(sourceId: string) {
  return ['sumber', 'detail', sourceId] as const;
}

export function useDaftarSumber(projectId?: string) {
  return useQuery({
    queryKey: kunciDaftarSumber(projectId ?? ''),
    enabled: Boolean(projectId),
    queryFn: async () => {
      const res = await panggilApi<{ sources: SumberDto[] }>(
        `/api/v1/projects/${projectId}/sources`,
      );
      return res.sources;
    },
    staleTime: 15_000,
  });
}

export function useDetailSumber(sourceId?: string) {
  return useQuery({
    queryKey: kunciDetailSumber(sourceId ?? ''),
    enabled: Boolean(sourceId),
    queryFn: () => panggilApi<DetailSumberDto>(`/api/v1/sources/${sourceId}`),
    refetchInterval: (query) => {
      const status = query.state.data?.source.status;
      if (status === 'pending' || status === 'processing') {
        return 1200;
      }
      return false;
    },
  });
}

export function useBuatSumber(projectId: string) {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: (masukan: MasukanBuatSumber) =>
      panggilApi<ResponBuatSumberDto>(`/api/v1/projects/${projectId}/sources`, {
        method: 'POST',
        body: masukan,
      }),
    onSuccess: (hasil) => {
      void klien.invalidateQueries({ queryKey: kunciDaftarSumber(projectId) });
      klien.setQueryData<DetailSumberDto>(kunciDetailSumber(hasil.source.id), {
        source: hasil.source,
        segments: hasil.segments,
      });
    },
  });
}

export function useProsesUlangSumber(projectId: string, sourceId: string) {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: () =>
      panggilApi<DetailSumberDto>(`/api/v1/sources/${sourceId}/reprocess`, {
        method: 'POST',
        body: {},
      }),
    onSuccess: (detail) => {
      klien.setQueryData(kunciDetailSumber(sourceId), detail);
      void klien.invalidateQueries({ queryKey: kunciDaftarSumber(projectId) });
    },
  });
}

export function useHapusTeksMentah(projectId: string, sourceId: string) {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: () =>
      panggilApi<{ source: SumberDto }>(`/api/v1/sources/${sourceId}/raw`, {
        method: 'DELETE',
      }),
    onSuccess: (res) => {
      klien.setQueryData<DetailSumberDto>(kunciDetailSumber(sourceId), {
        source: res.source,
        segments: [],
      });
      void klien.invalidateQueries({ queryKey: kunciDaftarSumber(projectId) });
    },
  });
}
