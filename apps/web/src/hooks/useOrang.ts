import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MasukanBuatOrang, OrangDto } from '@notula/shared';
import { panggilApi } from '../lib/klien-api.js';

export const KUNCI_ORANG = ['orang', 'daftar'] as const;

export function useDaftarOrang(aktif: boolean = true) {
  return useQuery({
    queryKey: KUNCI_ORANG,
    enabled: aktif,
    queryFn: async () => {
      const res = await panggilApi<{ people: OrangDto[] }>('/api/v1/people');
      return res.people;
    },
  });
}

export function useTambahOrang() {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: async (masukan: MasukanBuatOrang) => {
      const res = await panggilApi<{ person: OrangDto }>('/api/v1/people', {
        method: 'POST',
        body: masukan,
      });
      return res.person;
    },
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: KUNCI_ORANG });
    },
  });
}

export function useHapusOrang() {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: (personId: string) =>
      panggilApi<void>(`/api/v1/people/${personId}`, { method: 'DELETE' }),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: KUNCI_ORANG });
    },
  });
}
