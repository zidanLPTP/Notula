import type {
  DetailItemDto,
  FilterItemQuery,
  ItemDto,
  MasukanAksiMassalItem,
  MasukanBuatItemManual,
  MasukanSuntingItem,
  OverridesGabungDto,
} from '@notula/shared';
import { GalatAplikasi } from '../../infra/error.js';
import type { ProyekRepository } from '../proyek/proyek.repository.js';
import type { ItemRepository } from './item.repository.js';

export class ItemService {
  constructor(
    private readonly repo: ItemRepository,
    private readonly proyekRepo: ProyekRepository,
  ) {}

  daftar(workspaceId: string, filter: FilterItemQuery): ItemDto[] {
    if (filter.project_id) {
      const proyek = this.proyekRepo.cariDenganId(workspaceId, filter.project_id);
      if (!proyek) {
        throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
      }
    }
    return this.repo.daftarItem(workspaceId, filter);
  }

  ambilDetail(workspaceId: string, itemId: string): DetailItemDto {
    const detail = this.repo.ambilDetail(workspaceId, itemId);
    if (!detail) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Item tidak ditemukan.');
    }
    return detail;
  }

  buatManual(params: {
    workspaceId: string;
    actorLabel: string;
    masukan: MasukanBuatItemManual;
  }): DetailItemDto {
    const proyek = this.proyekRepo.cariDenganId(params.workspaceId, params.masukan.project_id);
    if (!proyek) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }
    return this.repo.buatManual(params);
  }

  sunting(params: {
    workspaceId: string;
    actorLabel: string;
    itemId: string;
    masukan: MasukanSuntingItem;
  }): DetailItemDto {
    const hasil = this.repo.suntingItem(params);
    if (!hasil) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Item tidak ditemukan.');
    }
    return hasil;
  }

  aksiMassal(workspaceId: string, actorLabel: string, masukan: MasukanAksiMassalItem): ItemDto[] {
    const proyek = this.proyekRepo.cariDenganId(workspaceId, masukan.project_id);
    if (!proyek) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }
    return this.repo.aksiMassal(workspaceId, actorLabel, masukan);
  }

  gabung(
    workspaceId: string,
    actorLabel: string,
    sourceItemId: string,
    targetItemId: string,
    overrides?: OverridesGabungDto,
  ): DetailItemDto {
    if (sourceItemId === targetItemId) {
      throw new GalatAplikasi(
        400,
        'VALIDASI_GAGAL',
        'Item tidak bisa digabung dengan dirinya sendiri.',
      );
    }
    const hasil = this.repo.gabungItem(
      workspaceId,
      actorLabel,
      sourceItemId,
      targetItemId,
      overrides,
    );
    if (!hasil) {
      throw new GalatAplikasi(
        404,
        'TIDAK_DITEMUKAN',
        'Item asal atau target penggabungan tidak ditemukan dalam proyek ini.',
      );
    }
    return hasil;
  }

  pisah(workspaceId: string, actorLabel: string, itemId: string): DetailItemDto {
    const hasil = this.repo.pisahItem(workspaceId, actorLabel, itemId);
    if (!hasil) {
      throw new GalatAplikasi(
        404,
        'TIDAK_DITEMUKAN',
        'Item tidak ditemukan atau tidak sedang tergabung.',
      );
    }
    return hasil;
  }
}
