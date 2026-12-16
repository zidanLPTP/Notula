import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ItemDto,
  MasukanBuatShareLink,
  MasukanMutasiTamu,
  MasukanSuntingShareLink,
  ResponSharedDto,
  ShareLinkDto,
} from '@notula/shared';
import { panggilApi } from '../lib/klien-api.js';

export function useDaftarShare() {
  return useQuery({
    queryKey: ['shares'],
    queryFn: async () => {
      const res = await panggilApi<{ shares: ShareLinkDto[] }>('/api/v1/shares');
      return res.shares;
    },
  });
}

export function useBuatShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (masukan: MasukanBuatShareLink) =>
      panggilApi<{ share: ShareLinkDto; token: string }>('/api/v1/shares', {
        method: 'POST',
        body: masukan,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['shares'] });
    },
  });
}

export function useSuntingShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: MasukanSuntingShareLink }) =>
      panggilApi<{ share: ShareLinkDto }>(`/api/v1/shares/${id}`, {
        method: 'PATCH',
        body: data,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['shares'] });
    },
  });
}

export function useCabutShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      panggilApi<void>(`/api/v1/shares/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['shares'] });
    },
  });
}

export function useDataTamu(token?: string) {
  return useQuery({
    queryKey: ['shared-guest', token],
    queryFn: () => panggilApi<ResponSharedDto>(`/api/v1/shared/${token}`),
    enabled: Boolean(token),
    retry: false,
  });
}

export function useMutasiTamu(token?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, data }: { itemId: string; data: MasukanMutasiTamu }) =>
      panggilApi<{ item: ItemDto; guest_alias: string }>(
        `/api/v1/shared/${token}/items/${itemId}`,
        {
          method: 'PATCH',
          body: data,
        },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['shared-guest', token] });
    },
  });
}
