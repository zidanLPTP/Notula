import type { OverridesGabungDto, ProposalItemDto, ProposalStatus } from '@notula/shared';
import { GalatAplikasi } from '../../infra/error.js';
import type { ProyekRepository } from '../proyek/proyek.repository.js';
import type { ProposalRepository } from './proposal.repository.js';

export class ProposalService {
  constructor(
    private readonly repo: ProposalRepository,
    private readonly proyekRepo: ProyekRepository,
  ) {}

  async daftarPerProyek(
    workspaceId: string,
    projectId: string,
    status?: ProposalStatus,
  ): Promise<ProposalItemDto[]> {
    const proyek = await this.proyekRepo.cariDenganId(workspaceId, projectId);
    if (!proyek) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }
    return this.repo.daftarPerProyek(workspaceId, projectId, status);
  }

  async terima(
    workspaceId: string,
    actorLabel: string,
    proposalId: string,
    overrides?: OverridesGabungDto,
  ): Promise<ProposalItemDto> {
    const hasil = await this.repo.terima(workspaceId, actorLabel, proposalId, overrides);
    if (!hasil) {
      throw new GalatAplikasi(
        404,
        'TIDAK_DITEMUKAN',
        'Usulan tidak ditemukan atau sudah diproses.',
      );
    }
    return hasil;
  }

  async abaikan(workspaceId: string, proposalId: string): Promise<ProposalItemDto> {
    const hasil = await this.repo.abaikan(workspaceId, proposalId);
    if (!hasil) {
      throw new GalatAplikasi(
        404,
        'TIDAK_DITEMUKAN',
        'Usulan tidak ditemukan atau sudah diproses.',
      );
    }
    return hasil;
  }
}
