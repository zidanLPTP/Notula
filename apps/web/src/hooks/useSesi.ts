import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  MasukanDaftar,
  MasukanMasuk,
  MasukanSuntingProfil,
  ProfilSaya,
} from '@notula/shared';
import { GalatApi, panggilApi, resetCacheCsrf } from '../lib/klien-api.js';

export const KUNCI_SESI = ['sesi-saya'] as const;

export function useSesi() {
  return useQuery<ProfilSaya | null>({
    queryKey: KUNCI_SESI,
    queryFn: async () => {
      try {
        return await panggilApi<ProfilSaya>('/api/v1/me');
      } catch (err) {
        if (err instanceof GalatApi && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 30_000,
  });
}

export function useDaftar() {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: (masukan: MasukanDaftar) =>
      panggilApi<ProfilSaya>('/api/v1/auth/register', { method: 'POST', body: masukan }),
    onSuccess: (data) => {
      resetCacheCsrf();
      klien.setQueryData(KUNCI_SESI, data);
    },
  });
}

export function useMasuk() {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: (masukan: MasukanMasuk) =>
      panggilApi<ProfilSaya>('/api/v1/auth/login', { method: 'POST', body: masukan }),
    onSuccess: (data) => {
      resetCacheCsrf();
      klien.setQueryData(KUNCI_SESI, data);
    },
  });
}

export function useKeluar() {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: () => panggilApi<void>('/api/v1/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      resetCacheCsrf();
      klien.setQueryData(KUNCI_SESI, null);
      klien.removeQueries({ queryKey: ['proyek'] });
      klien.removeQueries({ queryKey: ['orang'] });
    },
  });
}

export function useSuntingProfil() {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: (masukan: MasukanSuntingProfil) =>
      panggilApi<ProfilSaya>('/api/v1/me', { method: 'PATCH', body: masukan }),
    onSuccess: (data) => {
      klien.setQueryData(KUNCI_SESI, data);
    },
  });
}
