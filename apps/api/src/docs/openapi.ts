import { OpenAPIRegistry, OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import {
  skemaAksiMassalItem,
  skemaBuatItemManual,
  skemaBuatOrang,
  skemaBuatProyek,
  skemaBuatSumber,
  skemaDaftar,
  skemaDetailItem,
  skemaDetailSumber,
  skemaFilterItem,
  skemaGabungItem,
  skemaItem,
  skemaMasuk,
  skemaOrang,
  skemaProfilSaya,
  skemaProposalItem,
  skemaProyek,
  skemaResponBuatSumber,
  skemaSumber,
  skemaSuntingItem,
  skemaSuntingOrang,
  skemaSuntingProfil,
  skemaSuntingProyek,
} from '@notula/shared';
import { z } from 'zod';

const skemaGalatStandar = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export function buatSpesifikasiOpenApi() {
  const registry = new OpenAPIRegistry();

  registry.registerComponent('securitySchemes', 'cookieSesi', {
    type: 'apiKey',
    in: 'cookie',
    name: 'notula_session',
  });

  const responGalat = {
    400: {
      description: 'Validasi gagal',
      content: { 'application/json': { schema: skemaGalatStandar } },
    },
    401: {
      description: 'Belum masuk atau sesi kedaluwarsa',
      content: { 'application/json': { schema: skemaGalatStandar } },
    },
    403: {
      description: 'Token CSRF tidak valid',
      content: { 'application/json': { schema: skemaGalatStandar } },
    },
  };

  registry.registerPath({
    method: 'get',
    path: '/health',
    tags: ['Sistem'],
    summary: 'Cek kesehatan server dan status SQLite WAL',
    responses: {
      200: {
        description: 'Server dan basis data siap melayani',
        content: {
          'application/json': {
            schema: z.object({ ok: z.boolean(), wal: z.string(), time: z.string() }),
          },
        },
      },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/csrf-token',
    tags: ['Keamanan'],
    summary: 'Ambil token CSRF Double-Submit Cookie',
    responses: {
      200: {
        description: 'Token CSRF siap dipakai di header X-CSRF-Token',
        content: { 'application/json': { schema: z.object({ csrfToken: z.string() }) } },
      },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/register',
    tags: ['Autentikasi'],
    summary: 'Daftar akun pemilik dan buat ruang kerja pribadi',
    request: {
      body: { content: { 'application/json': { schema: skemaDaftar } } },
    },
    responses: {
      201: {
        description: 'Akun berhasil dibuat',
        content: { 'application/json': { schema: skemaProfilSaya } },
      },
      400: responGalat[400],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/login',
    tags: ['Autentikasi'],
    summary: 'Masuk pemilik menggunakan email dan kata sandi',
    request: {
      body: { content: { 'application/json': { schema: skemaMasuk } } },
    },
    responses: {
      200: {
        description: 'Berhasil masuk',
        content: { 'application/json': { schema: skemaProfilSaya } },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/logout',
    tags: ['Autentikasi'],
    summary: 'Keluar dan hapus sesi aktif',
    security: [{ cookieSesi: [] }],
    responses: {
      204: { description: 'Sesi dihapus' },
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/me',
    tags: ['Profil'],
    summary: 'Ambil profil pemilik dan ringkasan ruang kerja aktif',
    security: [{ cookieSesi: [] }],
    responses: {
      200: {
        description: 'Profil pemilik',
        content: { 'application/json': { schema: skemaProfilSaya } },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/v1/me',
    tags: ['Profil'],
    summary: 'Perbarui nama dan zona waktu pemilik',
    security: [{ cookieSesi: [] }],
    request: {
      body: { content: { 'application/json': { schema: skemaSuntingProfil } } },
    },
    responses: {
      200: {
        description: 'Profil diperbarui',
        content: { 'application/json': { schema: skemaProfilSaya } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/projects',
    tags: ['Proyek'],
    summary: 'Daftar proyek aktif di ruang kerja pemilik',
    security: [{ cookieSesi: [] }],
    responses: {
      200: {
        description: 'Daftar proyek',
        content: {
          'application/json': { schema: z.object({ projects: z.array(skemaProyek) }) },
        },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/projects',
    tags: ['Proyek'],
    summary: 'Buat proyek baru',
    security: [{ cookieSesi: [] }],
    request: {
      body: { content: { 'application/json': { schema: skemaBuatProyek } } },
    },
    responses: {
      201: {
        description: 'Proyek dibuat',
        content: { 'application/json': { schema: z.object({ project: skemaProyek }) } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/projects/{id}',
    tags: ['Proyek'],
    summary: 'Detail proyek berdasarkan ID',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: {
        description: 'Detail proyek',
        content: { 'application/json': { schema: z.object({ project: skemaProyek }) } },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/v1/projects/{id}',
    tags: ['Proyek'],
    summary: 'Perbarui konteks, nama, atau warna proyek',
    security: [{ cookieSesi: [] }],
    request: {
      params: z.object({ id: z.string() }),
      body: { content: { 'application/json': { schema: skemaSuntingProyek } } },
    },
    responses: {
      200: {
        description: 'Proyek diperbarui',
        content: { 'application/json': { schema: z.object({ project: skemaProyek }) } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/projects/{id}',
    tags: ['Proyek'],
    summary: 'Arsipkan proyek (menyetel archived_at)',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ id: z.string() }) },
    responses: {
      204: { description: 'Proyek diarsipkan' },
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/people',
    tags: ['Orang'],
    summary: 'Daftar entitas orang dan alias pencocokan penanggung jawab',
    security: [{ cookieSesi: [] }],
    responses: {
      200: {
        description: 'Daftar orang',
        content: {
          'application/json': { schema: z.object({ people: z.array(skemaOrang) }) },
        },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/people',
    tags: ['Orang'],
    summary: 'Tambah entitas orang baru',
    security: [{ cookieSesi: [] }],
    request: {
      body: { content: { 'application/json': { schema: skemaBuatOrang } } },
    },
    responses: {
      201: {
        description: 'Orang ditambahkan',
        content: { 'application/json': { schema: z.object({ person: skemaOrang }) } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/v1/people/{id}',
    tags: ['Orang'],
    summary: 'Perbarui nama tampilan atau alias orang',
    security: [{ cookieSesi: [] }],
    request: {
      params: z.object({ id: z.string() }),
      body: { content: { 'application/json': { schema: skemaSuntingOrang } } },
    },
    responses: {
      200: {
        description: 'Orang diperbarui',
        content: { 'application/json': { schema: z.object({ person: skemaOrang }) } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/people/{id}',
    tags: ['Orang'],
    summary: 'Hapus entitas orang dari ruang kerja',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ id: z.string() }) },
    responses: {
      204: { description: 'Orang dihapus' },
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/projects/{projectId}/sources',
    tags: ['Sumber'],
    summary: 'Daftar sumber teks dan rekaman audio dalam sebuah proyek',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ projectId: z.string() }) },
    responses: {
      200: {
        description: 'Daftar sumber proyek',
        content: {
          'application/json': { schema: z.object({ sources: z.array(skemaSumber) }) },
        },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/projects/{projectId}/sources',
    tags: ['Sumber'],
    summary: 'Tambah sumber baru (teks atau audio tertranskripsi) dan uraikan menjadi segmen',
    security: [{ cookieSesi: [] }],
    request: {
      params: z.object({ projectId: z.string() }),
      body: { content: { 'application/json': { schema: skemaBuatSumber } } },
    },
    responses: {
      201: {
        description: 'Sumber berhasil disimpan dan diurai menjadi segmen',
        content: { 'application/json': { schema: skemaResponBuatSumber } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/sources/{id}',
    tags: ['Sumber'],
    summary: 'Ambil detail sumber beserta status dan daftar segmen terurai',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: {
        description: 'Detail sumber',
        content: { 'application/json': { schema: skemaDetailSumber } },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/sources/{id}/reprocess',
    tags: ['Sumber'],
    summary:
      'Proses ulang segmen dari teks mentah sumber (kelak hanya mengganti draf dan mempertahankan item terkonfirmasi)',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: {
        description: 'Sumber berhasil diproses ulang',
        content: { 'application/json': { schema: skemaDetailSumber } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/sources/{id}/raw',
    tags: ['Sumber'],
    summary: 'Hapus teks mentah, segmen sumber, dan token indeks pencarian sambil mempertahankan metadata sumber',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: {
        description: 'Teks mentah dan segmen berhasil dihapus',
        content: { 'application/json': { schema: z.object({ source: skemaSumber }) } },
      },
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/items',
    tags: ['Item'],
    summary: 'Daftar dan cari item komitmen (FTS5) dengan filter proyek dan status',
    security: [{ cookieSesi: [] }],
    request: { query: skemaFilterItem },
    responses: {
      200: {
        description: 'Daftar item',
        content: { 'application/json': { schema: z.object({ items: z.array(skemaItem) }) } },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/items',
    tags: ['Item'],
    summary: 'Buat item atau catatan manual di Meja Koreksi',
    security: [{ cookieSesi: [] }],
    request: { body: { content: { 'application/json': { schema: skemaBuatItemManual } } } },
    responses: {
      201: {
        description: 'Item manual dibuat',
        content: { 'application/json': { schema: skemaDetailItem } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/items/{id}',
    tags: ['Item'],
    summary: 'Detail lengkap Side Peek item beserta bukti teragregasi, riwayat, dan usulan',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: {
        description: 'Detail item',
        content: { 'application/json': { schema: skemaDetailItem } },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/v1/items/{id}',
    tags: ['Item'],
    summary: 'Sunting atribut, status tinjau, atau status pengerjaan item',
    security: [{ cookieSesi: [] }],
    request: {
      params: z.object({ id: z.string() }),
      body: { content: { 'application/json': { schema: skemaSuntingItem } } },
    },
    responses: {
      200: {
        description: 'Item diperbarui',
        content: { 'application/json': { schema: skemaDetailItem } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/items/bulk',
    tags: ['Item'],
    summary: 'Aksi massal penerimaan atau penolakan draf di Meja Koreksi',
    security: [{ cookieSesi: [] }],
    request: { body: { content: { 'application/json': { schema: skemaAksiMassalItem } } } },
    responses: {
      200: {
        description: 'Daftar item yang diperbarui',
        content: { 'application/json': { schema: z.object({ items: z.array(skemaItem) }) } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/items/{id}/merge',
    tags: ['Item'],
    summary: 'Gabungkan item ke item target tanpa menghapus bukti asalnya',
    security: [{ cookieSesi: [] }],
    request: {
      params: z.object({ id: z.string() }),
      body: { content: { 'application/json': { schema: skemaGabungItem } } },
    },
    responses: {
      200: {
        description: 'Item digabung',
        content: { 'application/json': { schema: skemaDetailItem } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/items/{id}/unmerge',
    tags: ['Item'],
    summary: 'Batalkan penggabungan item dan pulihkan bukti asli secara utuh',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: {
        description: 'Penggabungan dibatalkan',
        content: { 'application/json': { schema: skemaDetailItem } },
      },
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/projects/{projectId}/proposals',
    tags: ['Usulan'],
    summary: 'Daftar usulan penggabungan atau perubahan status dalam proyek',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ projectId: z.string() }) },
    responses: {
      200: {
        description: 'Daftar usulan',
        content: {
          'application/json': { schema: z.object({ proposals: z.array(skemaProposalItem) }) },
        },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/proposals/{id}/accept',
    tags: ['Usulan'],
    summary: 'Setujui usulan perubahan status atau penggabungan',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: {
        description: 'Usulan disetujui',
        content: { 'application/json': { schema: z.object({ proposal: skemaProposalItem }) } },
      },
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/proposals/{id}/dismiss',
    tags: ['Usulan'],
    summary: 'Abaikan usulan perubahan status atau penggabungan',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: {
        description: 'Usulan diabaikan',
        content: { 'application/json': { schema: z.object({ proposal: skemaProposalItem }) } },
      },
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  const generator = new OpenApiGeneratorV31(registry.definitions);
  return generator.generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'API Notula',
      version: '0.1.0',
      description: 'Dokumentasi REST API v1 untuk ruang kerja komitmen Notula.',
    },
    servers: [{ url: '/' }],
  });
}
