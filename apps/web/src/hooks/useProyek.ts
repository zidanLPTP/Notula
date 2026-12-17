import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MasukanBuatProyek, MasukanSuntingProyek, ProyekDto } from '@notula/shared';
import { panggilApi } from '../lib/klien-api.js';
import { KUNCI_SESI } from './useSesi.js';

export const KUNCI_DAFTAR_PROYEK = ['proyek', 'daftar'] as const;
export const KUNCI_DAFTAR_ARSIP = ['proyek', 'arsip'] as const;

export function useDaftarProyek(aktif: boolean = true) {
  return useQuery({
    queryKey: KUNCI_DAFTAR_PROYEK,
    enabled: aktif,
    queryFn: async () => {
      const res = await panggilApi<{ projects: ProyekDto[] }>('/api/v1/projects');
      return res.projects;
    },
    staleTime: 20_000,
  });
}

export function useDaftarProyekArsip(aktif: boolean = true) {
  return useQuery({
    queryKey: KUNCI_DAFTAR_ARSIP,
    enabled: aktif,
    queryFn: async () => {
      const res = await panggilApi<{ projects: ProyekDto[] }>('/api/v1/projects/archived');
      return res.projects;
    },
    staleTime: 20_000,
  });
}

export function useDetailProyek(projectId?: string) {
  return useQuery({
    queryKey: ['proyek', 'detail', projectId],
    enabled: Boolean(projectId),
    queryFn: async () => {
      const res = await panggilApi<{ project: ProyekDto }>(`/api/v1/projects/${projectId}`);
      return res.project;
    },
  });
}

export function useBuatProyek() {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: async (masukan: MasukanBuatProyek) => {
      const res = await panggilApi<{ project: ProyekDto }>('/api/v1/projects', {
        method: 'POST',
        body: masukan,
      });
      return res.project;
    },
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: KUNCI_DAFTAR_PROYEK });
      void klien.invalidateQueries({ queryKey: KUNCI_SESI });
    },
  });
}

export function useSuntingProyek() {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: MasukanSuntingProyek }) => {
      const res = await panggilApi<{ project: ProyekDto }>(`/api/v1/projects/${id}`, {
        method: 'PATCH',
        body: data,
      });
      return res.project;
    },
    onSuccess: (proyek) => {
      void klien.invalidateQueries({ queryKey: KUNCI_DAFTAR_PROYEK });
      void klien.invalidateQueries({ queryKey: ['proyek', 'detail', proyek.id] });
    },
  });
}

export function useArsipkanProyek() {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: (projectId: string) =>
      panggilApi<void>(`/api/v1/projects/${projectId}`, { method: 'DELETE' }),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: KUNCI_DAFTAR_PROYEK });
      void klien.invalidateQueries({ queryKey: KUNCI_DAFTAR_ARSIP });
      void klien.invalidateQueries({ queryKey: KUNCI_SESI });
    },
  });
}

export function usePulihkanProyek() {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: async (projectId: string) => {
      const res = await panggilApi<{ project: ProyekDto }>(`/api/v1/projects/${projectId}/restore`, {
        method: 'POST',
      });
      return res.project;
    },
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: KUNCI_DAFTAR_PROYEK });
      void klien.invalidateQueries({ queryKey: KUNCI_DAFTAR_ARSIP });
      void klien.invalidateQueries({ queryKey: KUNCI_SESI });
    },
  });
}

export function useHapusProyekPermanen() {
  const klien = useQueryClient();
  return useMutation({
    mutationFn: (projectId: string) =>
      panggilApi<void>(`/api/v1/projects/${projectId}/permanent`, { method: 'DELETE' }),
    onSuccess: () => {
      void klien.invalidateQueries({ queryKey: KUNCI_DAFTAR_PROYEK });
      void klien.invalidateQueries({ queryKey: KUNCI_DAFTAR_ARSIP });
      void klien.invalidateQueries({ queryKey: KUNCI_SESI });
    },
  });
}
