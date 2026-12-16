import type { MasukanBuatProyek, MasukanSuntingProyek } from '@notula/shared';
import { GalatAplikasi } from '../../infra/error.js';
import { buatIdUnik } from '../../infra/token.js';
import type { ProyekRepository } from './proyek.repository.js';

export class ProyekService {
  constructor(private readonly repo: ProyekRepository) {}

  daftar(workspaceId: string) {
    return this.repo.daftarAktif(workspaceId);
  }

  ambilDetail(workspaceId: string, projectId: string) {
    const proyek = this.repo.cariDenganId(workspaceId, projectId);
    if (!proyek) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }
    return proyek;
  }

  buat(workspaceId: string, masukan: MasukanBuatProyek) {
    const nowIso = new Date().toISOString();
    return this.repo.buat({
      id: buatIdUnik(),
      workspace_id: workspaceId,
      name: masukan.name,
      category: masukan.category,
      focus_summary: masukan.focus_summary,
      start_date: masukan.start_date ?? null,
      end_date: masukan.end_date ?? null,
      color: masukan.color,
      archived_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    });
  }

  sunting(workspaceId: string, projectId: string, masukan: MasukanSuntingProyek) {
    const pembaruan = {
      ...(masukan.name !== undefined ? { name: masukan.name } : {}),
      ...(masukan.focus_summary !== undefined ? { focus_summary: masukan.focus_summary } : {}),
      ...(masukan.category !== undefined ? { category: masukan.category } : {}),
      ...(masukan.color !== undefined ? { color: masukan.color } : {}),
      ...(masukan.start_date !== undefined ? { start_date: masukan.start_date } : {}),
      ...(masukan.end_date !== undefined ? { end_date: masukan.end_date } : {}),
      updated_at: new Date().toISOString(),
    };
    const hasil = this.repo.perbarui(workspaceId, projectId, pembaruan);
    if (!hasil) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }
    return hasil;
  }

  arsipkan(workspaceId: string, projectId: string) {
    const berhasil = this.repo.arsipkan(workspaceId, projectId, new Date().toISOString());
    if (!berhasil) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }
  }
}
