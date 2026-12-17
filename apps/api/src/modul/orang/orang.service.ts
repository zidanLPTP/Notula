import {
  bersihkanNamaOrang,
  type MasukanBuatOrang,
  type MasukanSuntingOrang,
} from '@notula/shared';
import { GalatAplikasi } from '../../infra/error.js';
import { buatIdUnik } from '../../infra/token.js';
import type { ProyekRepository } from '../proyek/proyek.repository.js';
import type { OrangRepository } from './orang.repository.js';

function rapikanDaftarAlias(aliases: string[], displayName?: string): string[] {
  const dilihat = new Set<string>();
  if (displayName) {
    dilihat.add(bersihkanNamaOrang(displayName).toLowerCase());
  }
  const hasil: string[] = [];
  for (const mentah of aliases) {
    const bersih = bersihkanNamaOrang(mentah);
    const kunci = bersih.toLowerCase();
    if (!bersih || dilihat.has(kunci)) continue;
    dilihat.add(kunci);
    hasil.push(bersih);
  }
  return hasil;
}

export class OrangService {
  constructor(
    private readonly repo: OrangRepository,
    private readonly proyekRepo: ProyekRepository,
  ) {}

  private async pastikanProyekAda(workspaceId: string, projectId: string): Promise<void> {
    const proyek = await this.proyekRepo.cariDenganId(workspaceId, projectId);
    if (!proyek) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }
  }

  async daftar(workspaceId: string, projectId: string) {
    await this.pastikanProyekAda(workspaceId, projectId);
    return this.repo.daftar(workspaceId, projectId);
  }

  async buat(workspaceId: string, projectId: string, masukan: MasukanBuatOrang) {
    await this.pastikanProyekAda(workspaceId, projectId);
    const namaBersih = bersihkanNamaOrang(masukan.display_name);
    const konflik = await this.repo.cariKonflikNama(workspaceId, projectId, namaBersih);
    if (konflik) {
      throw new GalatAplikasi(
        409,
        'DUPLIKAT',
        `Anggota "${konflik.display_name}" sudah terdaftar di proyek ini.`,
      );
    }

    return this.repo.buat({
      id: buatIdUnik(),
      workspace_id: workspaceId,
      project_id: projectId,
      display_name: namaBersih,
      aliases: rapikanDaftarAlias(masukan.aliases, namaBersih),
      user_id: null,
    });
  }

  async sunting(
    workspaceId: string,
    projectId: string,
    personId: string,
    masukan: MasukanSuntingOrang,
  ) {
    await this.pastikanProyekAda(workspaceId, projectId);
    const pembaruan: { display_name?: string; aliases?: string[] } = {};

    if (masukan.display_name !== undefined) {
      const namaBersih = bersihkanNamaOrang(masukan.display_name);
      const konflik = await this.repo.cariKonflikNama(
        workspaceId,
        projectId,
        namaBersih,
        personId,
      );
      if (konflik) {
        throw new GalatAplikasi(
          409,
          'DUPLIKAT',
          `Anggota "${konflik.display_name}" sudah terdaftar di proyek ini.`,
        );
      }
      pembaruan.display_name = namaBersih;
    }

    if (masukan.aliases !== undefined) {
      pembaruan.aliases = rapikanDaftarAlias(masukan.aliases, pembaruan.display_name);
    }

    const hasil = await this.repo.perbarui(workspaceId, projectId, personId, pembaruan);
    if (!hasil) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Data anggota tidak ditemukan.');
    }
    return hasil;
  }

  async hapus(workspaceId: string, projectId: string, personId: string) {
    await this.pastikanProyekAda(workspaceId, projectId);
    const terhapus = await this.repo.hapus(workspaceId, projectId, personId);
    if (!terhapus) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Data anggota tidak ditemukan.');
    }
  }
}
