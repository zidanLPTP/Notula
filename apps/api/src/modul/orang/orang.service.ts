import type { MasukanBuatOrang, MasukanSuntingOrang } from '@notula/shared';
import { GalatAplikasi } from '../../infra/error.js';
import { buatIdUnik } from '../../infra/token.js';
import type { OrangRepository } from './orang.repository.js';

export class OrangService {
  constructor(private readonly repo: OrangRepository) {}

  daftar(workspaceId: string) {
    return this.repo.daftar(workspaceId);
  }

  buat(workspaceId: string, masukan: MasukanBuatOrang) {
    return this.repo.buat({
      id: buatIdUnik(),
      workspace_id: workspaceId,
      display_name: masukan.display_name,
      aliases: masukan.aliases,
      user_id: null,
    });
  }

  sunting(workspaceId: string, personId: string, masukan: MasukanSuntingOrang) {
    const hasil = this.repo.perbarui(workspaceId, personId, masukan);
    if (!hasil) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Data orang tidak ditemukan.');
    }
    return hasil;
  }

  hapus(workspaceId: string, personId: string) {
    const terhapus = this.repo.hapus(workspaceId, personId);
    if (!terhapus) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Data orang tidak ditemukan.');
    }
  }
}
