import crypto from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { skemaBuatShareLink, skemaMutasiTamu, skemaSuntingShareLink } from '@notula/shared';
import type { CacheLruMemori } from '../../infra/cache-lru.js';
import { GalatAplikasi } from '../../infra/error.js';
import { ambilSesiPemilik } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';
import type { BerbagiRepository } from './berbagi.repository.js';

const NAMA_COOKIE_TAMU = 'notula_guest_session';

export function buatRouterBerbagi(opsi: {
  repo: BerbagiRepository;
  cache: CacheLruMemori;
  wajibAuth: RequestHandler;
  rateLimiterTamu: RequestHandler;
  isProduksi: boolean;
}): Router {
  const { repo, cache, wajibAuth, rateLimiterTamu, isProduksi } = opsi;
  const router = Router();

  // --- Rute Pemilik (Wajib Auth + CSRF) ---
  router.get('/shares', wajibAuth, (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const shares = repo.daftarTautan(sesi.workspaceId);
    res.json({ shares });
  });

  router.post('/shares', wajibAuth, (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const masukan = validasiPayload(skemaBuatShareLink, req.body);
    const hasil = repo.buatTautan(sesi.workspaceId, masukan);
    if (!hasil) {
      throw new GalatAplikasi(
        404,
        'TIDAK_DITEMUKAN',
        'Proyek atau sumber target tidak ditemukan atau sudah diarsipkan.',
      );
    }
    res.status(201).json(hasil);
  });

  router.patch('/shares/:id', wajibAuth, (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const masukan = validasiPayload(skemaSuntingShareLink, req.body);
    const hasil = repo.suntingTautan(sesi.workspaceId, String(req.params.id), masukan);
    if (!hasil) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Tautan berbagi tidak ditemukan.');
    }
    cache.hapusAwalan(`shared:${hasil.tokenHash}`);
    res.json({ share: hasil.share });
  });

  router.delete('/shares/:id', wajibAuth, (req, res) => {
    const sesi = ambilSesiPemilik(req);
    const tokenHash = repo.cabutTautan(sesi.workspaceId, String(req.params.id));
    if (!tokenHash) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Tautan berbagi tidak ditemukan.');
    }
    cache.hapusAwalan(`shared:${tokenHash}`);
    res.status(204).end();
  });

  // --- Rute Tamu Tanpa Login (Capability Token 256-bit) ---
  router.get('/shared/:token', rateLimiterTamu, (req, res) => {
    const tokenMentah = String(req.params.token ?? '');
    // Wajib validasi token_hash, revoked_at IS NULL, & archived_at IS NULL SEBELUM menyentuh cache/ETag!
    const konteks = repo.validasiKonteksTamu(tokenMentah);
    if (!konteks) {
      throw new GalatAplikasi(
        404,
        'TIDAK_DITEMUKAN',
        'Tautan berbagi tidak ditemukan, sudah dicabut, atau proyek telah diarsipkan.',
      );
    }

    const cookieTamu =
      typeof req.cookies?.[NAMA_COOKIE_TAMU] === 'string'
        ? req.cookies[NAMA_COOKIE_TAMU]
        : undefined;
    const sesiTamu = repo.pastikanSesiTamu(konteks.shareLink.id, cookieTamu);

    if (sesiTamu.cookieBaru) {
      res.cookie(NAMA_COOKIE_TAMU, sesiTamu.cookieBaru, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProduksi,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/',
      });
    }

    const kunciCache = `shared:${konteks.shareLink.token_hash}:${konteks.shareLink.permission}:${
      konteks.shareLink.include_raw_text ? 1 : 0
    }`;

    let entri = cache.ambil<ReturnType<BerbagiRepository['muatDataTamu']>>(kunciCache);
    if (!entri) {
      const data = repo.muatDataTamu(konteks);
      entri = cache.simpan(kunciCache, data);
    }

    const etagLengkap = `"${crypto
      .createHash('sha256')
      .update(`${entri.etag}:${sesiTamu.aliasName}`)
      .digest('base64url')
      .slice(0, 16)}"`;

    if (req.headers['if-none-match'] === etagLengkap) {
      res.status(304).end();
      return;
    }

    res.setHeader('ETag', etagLengkap);
    res.json({
      ...entri.nilai,
      guest_alias: sesiTamu.aliasName,
    });
  });

  router.patch('/shared/:token/items/:itemId', rateLimiterTamu, (req, res) => {
    const tipeKonten = req.headers['content-type'] ?? '';
    if (!tipeKonten.includes('application/json')) {
      throw new GalatAplikasi(
        400,
        'VALIDASI_GAGAL',
        'Permintaan wajib memakai Content-Type application/json.',
      );
    }

    const tokenMentah = String(req.params.token ?? '');
    const konteks = repo.validasiKonteksTamu(tokenMentah);
    if (!konteks) {
      throw new GalatAplikasi(
        404,
        'TIDAK_DITEMUKAN',
        'Tautan berbagi tidak ditemukan, sudah dicabut, atau proyek telah diarsipkan.',
      );
    }

    if (konteks.shareLink.permission !== 'edit') {
      throw new GalatAplikasi(403, 'DILARANG', 'Tautan berbagi ini hanya memiliki izin lihat.');
    }

    const masukan = validasiPayload(skemaMutasiTamu, req.body);

    const cookieTamu =
      typeof req.cookies?.[NAMA_COOKIE_TAMU] === 'string'
        ? req.cookies[NAMA_COOKIE_TAMU]
        : undefined;
    const sesiTamu = repo.pastikanSesiTamu(konteks.shareLink.id, cookieTamu);

    if (sesiTamu.cookieBaru) {
      res.cookie(NAMA_COOKIE_TAMU, sesiTamu.cookieBaru, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProduksi,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/',
      });
    }

    const hasil = repo.mutasiItemTamu({
      konteks,
      itemId: String(req.params.itemId),
      aliasKucing: sesiTamu.aliasName,
      masukan,
    });

    if (hasil.status !== 200) {
      const kode =
        hasil.status === 403
          ? 'DILARANG'
          : hasil.status === 404
            ? 'TIDAK_DITEMUKAN'
            : 'VALIDASI_GAGAL';
      throw new GalatAplikasi(hasil.status, kode, hasil.pesan);
    }

    cache.hapusAwalan(`shared:${konteks.shareLink.token_hash}`);
    cache.hapusAwalan(`${konteks.project.workspace_id}:`);
    res.json({ item: hasil.item, guest_alias: sesiTamu.aliasName });
  });

  return router;
}
