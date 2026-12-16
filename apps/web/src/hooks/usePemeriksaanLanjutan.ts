import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  MasukanPengaturanPemeriksaan,
  PengaturanPemeriksaanDto,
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
