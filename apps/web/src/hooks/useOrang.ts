import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MasukanBuatOrang, MasukanSuntingOrang, OrangDto } from '@notula/shared';
import { panggilApi } from '../lib/klien-api.js';

export function kunciOrangProyek(projectId: string | undefined) {
  return ['orang', 'daftar', projectId ?? ''] as const;
}

export function useDaftarOrang(projectId: string | undefined, aktif: boolean = true) {
  return useQuery({
    queryKey: kunciOrangProyek(projectId),
    enabled: Boolean(projectId) && aktif,
    queryFn: async () => {
      const res = await panggilApi<{ people: OrangDto[] }>(
        `/api/v1/projects/${projectId}/people`,
      );
      return res.people;
    },
  });
}

export function useTambahOrang(projectId: string) {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: async (masukan: MasukanBuatOrang) => {
      const res = await panggilApi<{ person: OrangDto }>(
        `/api/v1/projects/${projectId}/people`,
        {
          method: 'POST',
          body: masukan,
        },
      );
      return res.person;
    },
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: kunciOrangProyek(projectId) });
    },
  });
}

export function useSuntingOrang(projectId: string) {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: async ({
      personId,
      masukan,
    }: {
      personId: string;
      masukan: MasukanSuntingOrang;
    }) => {
      const res = await panggilApi<{ person: OrangDto }>(
        `/api/v1/projects/${projectId}/people/${personId}`,
        {
          method: 'PATCH',
          body: masukan,
        },
      );
      return res.person;
    },
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: kunciOrangProyek(projectId) });
    },
  });
}

export function useHapusOrang(projectId: string) {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: (personId: string) =>
      panggilApi<void>(`/api/v1/projects/${projectId}/people/${personId}`, { method: 'DELETE' }),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: kunciOrangProyek(projectId) });
    },
  });
}
