import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProposalItemDto, ProposalStatus } from '@notula/shared';
import { panggilApi } from '../lib/klien-api.js';

export function useDaftarProposal(projectId?: string, status: ProposalStatus = 'pending') {
  return useQuery({
    queryKey: ['proposals', projectId, status],
    queryFn: async () => {
      const res = await panggilApi<{ proposals: ProposalItemDto[] }>(
        `/api/v1/projects/${projectId}/proposals?status=${status}`,
      );
      return res.proposals;
    },
    enabled: Boolean(projectId),
  });
}

export function useTerimaProposal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (proposalId: string) =>
      panggilApi<{ proposal: ProposalItemDto }>(`/api/v1/proposals/${proposalId}/accept`, {
        method: 'POST',
        body: {},
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['proposals'] });
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['item-detail'] });
    },
  });
}

export function useAbaikanProposal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (proposalId: string) =>
      panggilApi<{ proposal: ProposalItemDto }>(`/api/v1/proposals/${proposalId}/dismiss`, {
        method: 'POST',
        body: {},
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['proposals'] });
    },
  });
}
