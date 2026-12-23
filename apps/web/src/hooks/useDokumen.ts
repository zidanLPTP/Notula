import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  DetailDokumenDto,
  DokumenDto,
  MasukanUnggahDokumen,
} from '@notula/shared';
import { panggilApi } from '../lib/klien-api.js';

export function useDaftarDokumen(projectId: string) {
  return useQuery<DokumenDto[]>({
    queryKey: ['dokumen', projectId],
    queryFn: async () => {
      const res = await panggilApi<{ documents: DokumenDto[] }>(
        `/api/v1/projects/${projectId}/documents`,
      );
      return res.documents;
    },
    enabled: Boolean(projectId),
  });
}

export function useDetailDokumen(projectId: string, docId: string | null) {
  return useQuery<DetailDokumenDto>({
    queryKey: ['dokumen', projectId, docId],
    queryFn: () =>
      panggilApi<DetailDokumenDto>(`/api/v1/projects/${projectId}/documents/${docId}`),
    enabled: Boolean(projectId && docId),
  });
}

export function useUnggahDokumen(projectId: string) {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: (masukan: MasukanUnggahDokumen) =>
      panggilApi<DetailDokumenDto>(`/api/v1/projects/${projectId}/documents`, {
        method: 'POST',
        body: masukan,
      }),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: ['dokumen', projectId] });
    },
  });
}

export function useProsesUlangDokumen(projectId: string) {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: (docId: string) =>
      panggilApi<DetailDokumenDto>(`/api/v1/projects/${projectId}/documents/${docId}/reprocess`, {
        method: 'POST',
      }),
    onSuccess: (_data, docId) => {
      void klien.invalidateQueries({ queryKey: ['dokumen', projectId] });
      void klien.invalidateQueries({ queryKey: ['dokumen', projectId, docId] });
    },
  });
}

export function useHapusDokumen(projectId: string) {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: (docId: string) =>
      panggilApi<void>(`/api/v1/projects/${projectId}/documents/${docId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: ['dokumen', projectId] });
    },
  });
}
