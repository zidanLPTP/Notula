import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  HasilTesPenyediaDto,
  MasukanPengaturanPemeriksaan,
  MasukanTambahPenyediaPemeriksaan,
  MasukanUbahPenyediaPemeriksaan,
  PengaturanPemeriksaanDto,
  PenyediaPemeriksaanDto,
  StatistikKuotaDto,
} from '@notula/shared';
import { panggilApi } from '../lib/klien-api.js';

export function usePengaturanPemeriksaan() {
  return useQuery({
    queryKey: ['settings-processing'],
    queryFn: async () => {
      const res = await panggilApi<{ settings: PengaturanPemeriksaanDto }>(
        '/api/v1/settings/processing',
      );
      return res.settings;
    },
  });
}

export function useSimpanPengaturanPemeriksaan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (masukan: MasukanPengaturanPemeriksaan) => {
      const res = await panggilApi<{ settings: PengaturanPemeriksaanDto }>(
        '/api/v1/settings/processing',
        {
          method: 'PUT',
          body: masukan,
        },
      );
      return res.settings;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings-processing'] });
      void queryClient.invalidateQueries({ queryKey: ['usage-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['settings-providers'] });
    },
  });
}

export function useDaftarPenyedia() {
  return useQuery({
    queryKey: ['settings-providers'],
    queryFn: async () => {
      const res = await panggilApi<{ providers: PenyediaPemeriksaanDto[] }>(
        '/api/v1/settings/processing/providers',
      );
      return res.providers;
    },
  });
}

export function useTambahPenyedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (masukan: MasukanTambahPenyediaPemeriksaan) => {
      const res = await panggilApi<{ provider: PenyediaPemeriksaanDto }>(
        '/api/v1/settings/processing/providers',
        {
          method: 'POST',
          body: masukan,
        },
      );
      return res.provider;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings-providers'] });
    },
  });
}

export function useUbahPenyedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      masukan,
    }: {
      id: string;
      masukan: MasukanUbahPenyediaPemeriksaan;
    }) => {
      const res = await panggilApi<{ provider: PenyediaPemeriksaanDto }>(
        `/api/v1/settings/processing/providers/${id}`,
        {
          method: 'PUT',
          body: masukan,
        },
      );
      return res.provider;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings-providers'] });
    },
  });
}

export function useHapusPenyedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await panggilApi<void>(`/api/v1/settings/processing/providers/${id}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings-providers'] });
    },
  });
}

export function useResetPenyedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await panggilApi<{ provider: PenyediaPemeriksaanDto }>(
        `/api/v1/settings/processing/providers/${id}/reset`,
        {
          method: 'POST',
        },
      );
      return res.provider;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings-providers'] });
    },
  });
}

export function useTesPenyedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await panggilApi<{ result: HasilTesPenyediaDto }>(
        `/api/v1/settings/processing/providers/${id}/test`,
        {
          method: 'POST',
        },
      );
      return res.result;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings-providers'] });
    },
  });
}

export function useStatistikKuota() {
  return useQuery({
    queryKey: ['usage-stats'],
    queryFn: async () => {
      const res = await panggilApi<{ usage: StatistikKuotaDto }>('/api/v1/usage');
      return res.usage;
    },
  });
}
