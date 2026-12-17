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

  async daftar(workspaceId: string, filter: FilterItemQuery): Promise<ItemDto[]> {
    if (filter.project_id) {
      const proyek = await this.proyekRepo.cariDenganId(workspaceId, filter.project_id);
      if (!proyek) {
        throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
      }
    }
    return this.repo.daftarItem(workspaceId, filter);
  }

  async ambilDetail(workspaceId: string, itemId: string): Promise<DetailItemDto> {
    const detail = await this.repo.ambilDetail(workspaceId, itemId);
    if (!detail) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Item tidak ditemukan.');
    }
    return detail;
  }

  async buatManual(params: {
    workspaceId: string;
    actorLabel: string;
    masukan: MasukanBuatItemManual;
  }): Promise<DetailItemDto> {
    const proyek = await this.proyekRepo.cariDenganId(params.workspaceId, params.masukan.project_id);
    if (!proyek) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }
    return this.repo.buatManual(params);
  }

  async sunting(params: {
    workspaceId: string;
    actorLabel: string;
    itemId: string;
    masukan: MasukanSuntingItem;
  }): Promise<DetailItemDto> {
    const hasil = await this.repo.suntingItem(params);
    if (!hasil) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Item tidak ditemukan.');
    }
    return hasil;
  }

  async aksiMassal(
    workspaceId: string,
    actorLabel: string,
    masukan: MasukanAksiMassalItem,
  ): Promise<ItemDto[]> {
    const proyek = await this.proyekRepo.cariDenganId(workspaceId, masukan.project_id);
    if (!proyek) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }
    return this.repo.aksiMassal(workspaceId, actorLabel, masukan);
  }

  async gabung(
    workspaceId: string,
    actorLabel: string,
    sourceItemId: string,
    targetItemId: string,
    overrides?: OverridesGabungDto,
  ): Promise<DetailItemDto> {
    if (sourceItemId === targetItemId) {
      throw new GalatAplikasi(
        400,
        'VALIDASI_GAGAL',
        'Item tidak bisa digabung dengan dirinya sendiri.',
      );
    }
    const hasil = await this.repo.gabungItem(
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

  async pisah(workspaceId: string, actorLabel: string, itemId: string): Promise<DetailItemDto> {
    const hasil = await this.repo.pisahItem(workspaceId, actorLabel, itemId);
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
