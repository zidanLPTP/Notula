import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  HasilDaftar,
  MasukanDaftar,
  MasukanKirimUlangVerifikasi,
  MasukanLupaSandi,
  MasukanMasuk,
  MasukanResetSandi,
  MasukanSuntingProfil,
  MasukanUbahSandi,
  MasukanVerifikasiEmail,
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
      panggilApi<HasilDaftar>('/api/v1/auth/register', { method: 'POST', body: masukan }),
    onSuccess: (data) => {
      resetCacheCsrf();
      if (!data.requiresVerification) {
        klien.setQueryData(KUNCI_SESI, { user: data.user, workspace: data.workspace });
      }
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

export function useLupaSandi() {
  return useMutation({
    mutationFn: (masukan: MasukanLupaSandi) =>
      panggilApi<{ ok: boolean; message: string }>('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: masukan,
      }),
  });
}

export function useResetSandi() {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: (masukan: MasukanResetSandi) =>
      panggilApi<{ ok: boolean; message: string }>('/api/v1/auth/reset-password', {
        method: 'POST',
        body: masukan,
      }),
    onSuccess: () => {
      resetCacheCsrf();
      klien.setQueryData(KUNCI_SESI, null);
    },
  });
}

export function useVerifikasiEmail() {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: (masukan: MasukanVerifikasiEmail) =>
      panggilApi<{ ok: boolean; emailVerified: boolean; message: string }>(
        '/api/v1/auth/verify-email',
        {
          method: 'POST',
          body: masukan,
        },
      ),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: KUNCI_SESI });
    },
  });
}

export function useKirimUlangVerifikasi() {
  return useMutation({
    mutationFn: (masukan: MasukanKirimUlangVerifikasi) =>
      panggilApi<{ ok: boolean; message: string }>('/api/v1/auth/resend-verification', {
        method: 'POST',
        body: masukan,
      }),
  });
}

export function useUbahSandi() {
  return useMutation({
    mutationFn: (masukan: MasukanUbahSandi) =>
      panggilApi<{ ok: boolean; message: string }>('/api/v1/auth/change-password', {
        method: 'POST',
        body: masukan,
      }),
  });
}
