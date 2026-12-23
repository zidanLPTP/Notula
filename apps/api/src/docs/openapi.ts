import { OpenAPIRegistry, OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import {
  skemaAksiMassalItem,
  skemaBuatItemManual,
  skemaBuatOrang,
  skemaBuatProyek,
  skemaBuatShareLink,
  skemaBuatSumber,
  skemaDaftar,
  skemaDetailDokumenDto,
  skemaDetailItem,
  skemaDetailSumber,
  skemaDokumenDto,
  skemaEventKalender,
  skemaFilterItem,
  skemaGabungItem,
  skemaHasilDaftar,
  skemaHasilTesPenyedia,
  skemaItem,
  skemaKirimUlangVerifikasi,
  skemaLupaSandi,
  skemaMasuk,
  skemaMutasiTamu,
  skemaOrang,
  skemaPengaturanPemeriksaan,
  skemaPenyediaPemeriksaan,
  skemaProfilSaya,
  skemaProposalItem,
  skemaProyek,
  skemaQueryCariGlobal,
  skemaQueryKalender,
  skemaResetSandi,
  skemaResponBuatSumber,
  skemaResponShared,
  skemaShareLink,
  skemaSimpanPengaturanPemeriksaan,
  skemaStatistikKuota,
  skemaSttTranskripsiInput,
  skemaSumber,
  skemaSuntingItem,
  skemaSuntingOrang,
  skemaSuntingProfil,
  skemaSuntingProyek,
  skemaSuntingShareLink,
  skemaTambahPenyediaPemeriksaan,
  skemaTanyaProyekInput,
  skemaTanyaProyekRespon,
  skemaTerimaProposal,
  skemaUbahPenyediaPemeriksaan,
  skemaUbahSandi,
  skemaUnggahDokumen,
  skemaVerifikasiEmail,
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

  registry.registerComponent('securitySchemes', 'csrfHeader', {
    type: 'apiKey',
    in: 'header',
    name: 'X-CSRF-Token',
    description:
      'Token Double-Submit Cookie dari GET /api/v1/csrf-token (wajib untuk seluruh mutasi pemilik selain rute login/register/email token publik).',
  });

  const responGalat = {
    400: {
      description: 'Validasi gagal atau permintaan tidak valid',
      content: { 'application/json': { schema: skemaGalatStandar } },
    },
    401: {
      description: 'Belum masuk atau sesi kedaluwarsa',
      content: { 'application/json': { schema: skemaGalatStandar } },
    },
    403: {
      description: 'Token CSRF tidak valid atau akses ditolak',
      content: { 'application/json': { schema: skemaGalatStandar } },
    },
    404: {
      description: 'Data tidak ditemukan',
      content: { 'application/json': { schema: skemaGalatStandar } },
    },
    409: {
      description: 'Konflik data (mis. email atau anggota sudah terdaftar)',
      content: { 'application/json': { schema: skemaGalatStandar } },
    },
    429: {
      description: 'Terlalu banyak permintaan (rate limit)',
      content: { 'application/json': { schema: skemaGalatStandar } },
    },
  };

  registry.registerPath({
    method: 'get',
    path: '/health',
    tags: ['Sistem'],
    summary: 'Cek kesehatan server dan koneksi PostgreSQL',
    responses: {
      200: {
        description: 'Server dan basis data siap melayani',
        content: {
          'application/json': {
            schema: z.object({ ok: z.boolean(), db: z.string(), time: z.string() }),
          },
        },
      },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/health',
    tags: ['Sistem'],
    summary: 'Cek kesehatan server dan koneksi PostgreSQL (v1)',
    responses: {
      200: {
        description: 'Server dan basis data siap melayani',
        content: {
          'application/json': {
            schema: z.object({ ok: z.boolean(), db: z.string(), time: z.string() }),
          },
        },
      },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/openapi.json',
    tags: ['Sistem'],
    summary: 'Unduh spesifikasi OpenAPI 3.1 dalam format JSON',
    responses: {
      200: {
        description: 'Dokumen OpenAPI JSON',
        content: {
          'application/json': { schema: z.record(z.string(), z.unknown()) },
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
        content: { 'application/json': { schema: skemaHasilDaftar } },
      },
      400: responGalat[400],
      409: responGalat[409],
      429: responGalat[429],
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
      403: responGalat[403],
      429: responGalat[429],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/forgot-password',
    tags: ['Autentikasi'],
    summary: 'Minta tautan atur ulang kata sandi melalui email (respons netral anti-enumerasi)',
    request: {
      body: { content: { 'application/json': { schema: skemaLupaSandi } } },
    },
    responses: {
      200: {
        description: 'Permintaan diproses secara netral',
        content: {
          'application/json': {
            schema: z.object({ ok: z.boolean(), message: z.string() }),
          },
        },
      },
      400: responGalat[400],
      429: responGalat[429],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/reset-password',
    tags: ['Autentikasi'],
    summary: 'Atur ulang kata sandi dengan token satu kali pakai dan cabut semua sesi aktif',
    request: {
      body: { content: { 'application/json': { schema: skemaResetSandi } } },
    },
    responses: {
      200: {
        description: 'Kata sandi berhasil diperbarui',
        content: {
          'application/json': {
            schema: z.object({ ok: z.boolean(), message: z.string() }),
          },
        },
      },
      400: responGalat[400],
      429: responGalat[429],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/verify-email',
    tags: ['Autentikasi'],
    summary: 'Verifikasi alamat email pemilik menggunakan token satu kali pakai',
    request: {
      body: { content: { 'application/json': { schema: skemaVerifikasiEmail } } },
    },
    responses: {
      200: {
        description: 'Alamat email berhasil diverifikasi',
        content: {
          'application/json': {
            schema: z.object({
              ok: z.boolean(),
              emailVerified: z.boolean(),
              message: z.string(),
            }),
          },
        },
      },
      400: responGalat[400],
      429: responGalat[429],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/resend-verification',
    tags: ['Autentikasi'],
    summary: 'Kirim ulang tautan verifikasi email (respons netral dengan cooldown 60 detik)',
    request: {
      body: { content: { 'application/json': { schema: skemaKirimUlangVerifikasi } } },
    },
    responses: {
      200: {
        description: 'Permintaan diproses secara netral',
        content: {
          'application/json': {
            schema: z.object({ ok: z.boolean(), message: z.string() }),
          },
        },
      },
      400: responGalat[400],
      429: responGalat[429],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/change-password',
    tags: ['Autentikasi'],
    summary: 'Ubah kata sandi pemilik yang sedang masuk (opsional cabut sesi perangkat lain)',
    security: [{ cookieSesi: [], csrfHeader: [] }],
    request: {
      body: { content: { 'application/json': { schema: skemaUbahSandi } } },
    },
    responses: {
      200: {
        description: 'Kata sandi berhasil diperbarui',
        content: {
          'application/json': {
            schema: z.object({ ok: z.boolean(), message: z.string() }),
          },
        },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
      429: responGalat[429],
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
    path: '/api/v1/projects/archived',
    tags: ['Proyek'],
    summary: 'Daftar proyek yang sudah diarsipkan',
    security: [{ cookieSesi: [] }],
    responses: {
      200: {
        description: 'Daftar proyek arsip',
        content: { 'application/json': { schema: z.object({ projects: z.array(skemaProyek) }) } },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/projects/{id}/restore',
    tags: ['Proyek'],
    summary: 'Pulihkan proyek yang diarsipkan menjadi aktif kembali',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ id: z.string() }) },
    responses: {
      200: {
        description: 'Proyek dipulihkan',
        content: { 'application/json': { schema: z.object({ project: skemaProyek }) } },
      },
      401: responGalat[401],
      403: responGalat[403],
      404: { description: 'Proyek arsip tidak ditemukan' },
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/projects/{id}/permanent',
    tags: ['Proyek'],
    summary: 'Hapus proyek beserta seluruh datanya secara permanen',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ id: z.string() }) },
    responses: {
      204: { description: 'Proyek dihapus permanen' },
      401: responGalat[401],
      403: responGalat[403],
      404: { description: 'Proyek tidak ditemukan' },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/projects/{projectId}/people',
    tags: ['Orang'],
    summary: 'Daftar anggota proyek dan alias pencocokan penanggung jawab',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ projectId: z.string() }) },
    responses: {
      200: {
        description: 'Daftar anggota proyek',
        content: {
          'application/json': { schema: z.object({ people: z.array(skemaOrang) }) },
        },
      },
      401: responGalat[401],
      404: { description: 'Proyek tidak ditemukan' },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/projects/{projectId}/people',
    tags: ['Orang'],
    summary: 'Tambah anggota baru ke proyek',
    security: [{ cookieSesi: [] }],
    request: {
      params: z.object({ projectId: z.string() }),
      body: { content: { 'application/json': { schema: skemaBuatOrang } } },
    },
    responses: {
      201: {
        description: 'Anggota ditambahkan',
        content: { 'application/json': { schema: z.object({ person: skemaOrang }) } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
      404: { description: 'Proyek atau anggota tidak ditemukan' },
      409: { description: 'Anggota sudah terdaftar di proyek ini' },
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/v1/projects/{projectId}/people/{personId}',
    tags: ['Orang'],
    summary: 'Perbarui nama tampilan atau alias anggota proyek',
    security: [{ cookieSesi: [] }],
    request: {
      params: z.object({ projectId: z.string(), personId: z.string() }),
      body: { content: { 'application/json': { schema: skemaSuntingOrang } } },
    },
    responses: {
      200: {
        description: 'Anggota diperbarui',
        content: { 'application/json': { schema: z.object({ person: skemaOrang }) } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
      404: { description: 'Proyek atau anggota tidak ditemukan' },
      409: { description: 'Anggota sudah terdaftar di proyek ini' },
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/projects/{projectId}/people/{personId}',
    tags: ['Orang'],
    summary: 'Hapus anggota dari proyek',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ projectId: z.string(), personId: z.string() }) },
    responses: {
      204: { description: 'Anggota dihapus' },
      401: responGalat[401],
      403: responGalat[403],
      404: { description: 'Proyek atau anggota tidak ditemukan' },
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
      404: responGalat[404],
      429: responGalat[429],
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
    summary: 'Daftar dan cari item komitmen (PostgreSQL tsvector GIN) dengan filter proyek dan status',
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
    request: {
      params: z.object({ id: z.string() }),
      body: {
        required: false,
        content: { 'application/json': { schema: skemaTerimaProposal } },
      },
    },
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

  registry.registerPath({
    method: 'get',
    path: '/api/v1/calendar',
    tags: ['Kalender'],
    summary: 'Kalender Universal atau terfilter per proyek untuk item bertenggat',
    security: [{ cookieSesi: [] }],
    request: { query: skemaQueryKalender },
    responses: {
      200: {
        description: 'Daftar event kalender',
        content: { 'application/json': { schema: z.object({ events: z.array(skemaEventKalender) }) } },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/search',
    tags: ['Pencarian'],
    summary: 'Pencarian cepat lintas proyek (Ctrl K) lewat indeks PostgreSQL tsvector GIN',
    security: [{ cookieSesi: [] }],
    request: { query: skemaQueryCariGlobal },
    responses: {
      200: {
        description: 'Hasil pencarian global',
        content: {
          'application/json': {
            schema: z.object({ items: z.array(z.unknown()), segments: z.array(z.unknown()) }),
          },
        },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/shares',
    tags: ['Berbagi'],
    summary: 'Daftar tautan berbagi aktif milik workspace',
    security: [{ cookieSesi: [] }],
    responses: {
      200: {
        description: 'Daftar tautan berbagi',
        content: { 'application/json': { schema: z.object({ shares: z.array(skemaShareLink) }) } },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/shares',
    tags: ['Berbagi'],
    summary: 'Buat tautan berbagi proyek atau sumber baru (mengembalikan token mentah sekali)',
    security: [{ cookieSesi: [] }],
    request: { body: { content: { 'application/json': { schema: skemaBuatShareLink } } } },
    responses: {
      201: {
        description: 'Tautan berbagi dibuat',
        content: {
          'application/json': {
            schema: z.object({ share: skemaShareLink, token: z.string() }),
          },
        },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/v1/shares/{id}',
    tags: ['Berbagi'],
    summary: 'Ubah izin atau tampilan teks mentah tautan berbagi',
    security: [{ cookieSesi: [] }],
    request: {
      params: z.object({ id: z.string() }),
      body: { content: { 'application/json': { schema: skemaSuntingShareLink } } },
    },
    responses: {
      200: {
        description: 'Tautan berbagi diperbarui',
        content: { 'application/json': { schema: z.object({ share: skemaShareLink }) } },
      },
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/shares/{id}',
    tags: ['Berbagi'],
    summary: 'Cabut tautan berbagi sehingga tidak dapat diakses lagi oleh tamu',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ id: z.string() }) },
    responses: {
      204: { description: 'Tautan berbagi dicabut' },
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/shared/{token}',
    tags: ['Tamu'],
    summary: 'Akses ruang berbagi tamu tanpa login memakai capability token 256-bit',
    request: { params: z.object({ token: z.string() }) },
    responses: {
      200: {
        description: 'Data proyek atau sumber yang dibagikan',
        content: { 'application/json': { schema: skemaResponShared } },
      },
      404: responGalat[404],
      429: responGalat[429],
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/v1/shared/{token}/items/{itemId}',
    tags: ['Tamu'],
    summary: 'Sunting item terkonfirmasi oleh tamu Editor (allowlist 5 field aman, bebas CSRF)',
    request: {
      params: z.object({ token: z.string(), itemId: z.string() }),
      body: { content: { 'application/json': { schema: skemaMutasiTamu } } },
    },
    responses: {
      200: {
        description: 'Item diperbarui oleh tamu',
        content: {
          'application/json': { schema: z.object({ item: skemaItem, guest_alias: z.string() }) },
        },
      },
      400: responGalat[400],
      403: responGalat[403],
      404: responGalat[404],
      429: responGalat[429],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/settings/processing',
    tags: ['Pengaturan'],
    summary: 'Ambil pengaturan pemeriksaan lanjutan (kunci API tidak pernah dikembalikan)',
    security: [{ cookieSesi: [] }],
    responses: {
      200: {
        description: 'Pengaturan pemeriksaan lanjutan',
        content: {
          'application/json': { schema: z.object({ settings: skemaPengaturanPemeriksaan }) },
        },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'put',
    path: '/api/v1/settings/processing',
    tags: ['Pengaturan'],
    summary: 'Simpan mode pemeriksaan lanjutan, validasi anti-SSRF base_url, & enkripsi kunci AES-256-GCM',
    security: [{ cookieSesi: [] }],
    request: {
      body: { content: { 'application/json': { schema: skemaSimpanPengaturanPemeriksaan } } },
    },
    responses: {
      200: {
        description: 'Pengaturan tersimpan',
        content: {
          'application/json': { schema: z.object({ settings: skemaPengaturanPemeriksaan }) },
        },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/settings/processing/providers',
    tags: ['Pengaturan'],
    summary: 'Daftar model penyedia pemeriksaan lanjutan (maks. 3 slot, tanpa kunci API)',
    security: [{ cookieSesi: [] }],
    responses: {
      200: {
        description: 'Daftar model penyedia',
        content: {
          'application/json': {
            schema: z.object({ providers: z.array(skemaPenyediaPemeriksaan) }),
          },
        },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/settings/processing/providers',
    tags: ['Pengaturan'],
    summary: 'Tambah model penyedia pemeriksaan lanjutan (maks. 3 slot)',
    security: [{ cookieSesi: [] }],
    request: {
      body: { content: { 'application/json': { schema: skemaTambahPenyediaPemeriksaan } } },
    },
    responses: {
      201: {
        description: 'Model penyedia ditambahkan',
        content: {
          'application/json': { schema: z.object({ provider: skemaPenyediaPemeriksaan }) },
        },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'put',
    path: '/api/v1/settings/processing/providers/{id}',
    tags: ['Pengaturan'],
    summary: 'Ubah model penyedia, slot urutan, atau status jeda',
    security: [{ cookieSesi: [] }],
    request: {
      params: z.object({ id: z.string() }),
      body: { content: { 'application/json': { schema: skemaUbahPenyediaPemeriksaan } } },
    },
    responses: {
      200: {
        description: 'Model penyedia diperbarui',
        content: {
          'application/json': { schema: z.object({ provider: skemaPenyediaPemeriksaan }) },
        },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
      404: responGalat[404],
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/settings/processing/providers/{id}',
    tags: ['Pengaturan'],
    summary: 'Hapus model penyedia pemeriksaan lanjutan',
    security: [{ cookieSesi: [] }],
    request: {
      params: z.object({ id: z.string() }),
    },
    responses: {
      204: { description: 'Model penyedia dihapus' },
      401: responGalat[401],
      403: responGalat[403],
      404: responGalat[404],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/settings/processing/providers/{id}/reset',
    tags: ['Pengaturan'],
    summary: 'Aktifkan kembali model penyedia yang cooldown atau nonaktif otomatis',
    security: [{ cookieSesi: [] }],
    request: {
      params: z.object({ id: z.string() }),
    },
    responses: {
      200: {
        description: 'Model penyedia diaktifkan kembali',
        content: {
          'application/json': { schema: z.object({ provider: skemaPenyediaPemeriksaan }) },
        },
      },
      401: responGalat[401],
      403: responGalat[403],
      404: responGalat[404],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/settings/processing/providers/{id}/test',
    tags: ['Pengaturan'],
    summary: 'Uji koneksi model penyedia pemeriksaan lanjutan',
    security: [{ cookieSesi: [] }],
    request: {
      params: z.object({ id: z.string() }),
    },
    responses: {
      200: {
        description: 'Hasil uji koneksi model penyedia',
        content: {
          'application/json': { schema: z.object({ result: skemaHasilTesPenyedia }) },
        },
      },
      401: responGalat[401],
      403: responGalat[403],
      404: responGalat[404],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/usage',
    tags: ['Pengaturan'],
    summary: 'Ambil statistik pemakaian kuota bulanan dan rasio cache',
    security: [{ cookieSesi: [] }],
    responses: {
      200: {
        description: 'Statistik kuota bulanan',
        content: {
          'application/json': { schema: z.object({ usage: skemaStatistikKuota }) },
        },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/account/export.json',
    tags: ['Akun'],
    summary: 'Ekspor seluruh data akun pribadi dalam format JSON',
    security: [{ cookieSesi: [] }],
    responses: {
      200: {
        description: 'Berkas JSON ekspor data akun',
        content: {
          'application/json': { schema: z.record(z.string(), z.unknown()) },
        },
      },
      401: responGalat[401],
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/account',
    tags: ['Akun'],
    summary: 'Hapus akun pemilik beserta seluruh workspace, proyek, dan data terkait',
    security: [{ cookieSesi: [] }],
    responses: {
      204: { description: 'Akun dan seluruh data berhasil dihapus' },
      401: responGalat[401],
      403: responGalat[403],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/stt/transcribe',
    tags: ['Sumber'],
    summary:
      'Transkripsi rekaman audio (JSON base64, bukan multipart) melalui layanan STT eksternal berdiarisasi',
    security: [{ cookieSesi: [], csrfHeader: [] }],
    request: {
      body: {
        content: {
          'application/json': { schema: skemaSttTranskripsiInput },
        },
      },
    },
    responses: {
      200: {
        description: 'Hasil transkrip terstruktur beserta penanda has_speakers',
        content: {
          'application/json': { schema: z.record(z.string(), z.unknown()) },
        },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
      413: responGalat[400],
      429: responGalat[429],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/projects/{projectId}/documents',
    tags: ['Dokumen'],
    summary: 'Daftar dokumen pendukung proyek beserta status ekstraksi dan jumlah potongan',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ projectId: z.string() }) },
    responses: {
      200: {
        description: 'Daftar dokumen pendukung',
        content: {
          'application/json': { schema: z.object({ documents: z.array(skemaDokumenDto) }) },
        },
      },
      401: responGalat[401],
      404: responGalat[404],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/projects/{projectId}/documents',
    tags: ['Dokumen'],
    summary:
      'Unggah dokumen pendukung proyek (PDF, PNG/JPG/WebP, TXT/MD/CSV dalam JSON base64 dengan validasi magic bytes)',
    security: [{ cookieSesi: [], csrfHeader: [] }],
    request: {
      params: z.object({ projectId: z.string() }),
      body: { content: { 'application/json': { schema: skemaUnggahDokumen } } },
    },
    responses: {
      201: {
        description: 'Dokumen berhasil diunggah dan diekstrak menjadi potongan terindeks',
        content: { 'application/json': { schema: skemaDetailDokumenDto } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
      404: responGalat[404],
      409: responGalat[409],
      413: responGalat[400],
      429: responGalat[429],
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/projects/{projectId}/documents/{docId}',
    tags: ['Dokumen'],
    summary: 'Detail dokumen pendukung beserta seluruh potongan teks/tabel/gambar per halaman',
    security: [{ cookieSesi: [] }],
    request: { params: z.object({ projectId: z.string(), docId: z.string() }) },
    responses: {
      200: {
        description: 'Detail dokumen pendukung',
        content: { 'application/json': { schema: skemaDetailDokumenDto } },
      },
      401: responGalat[401],
      404: responGalat[404],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/projects/{projectId}/documents/{docId}/reprocess',
    tags: ['Dokumen'],
    summary: 'Proses ulang dokumen pendukung (mis. setelah VLM atau sidecar diaktifkan)',
    security: [{ cookieSesi: [], csrfHeader: [] }],
    request: { params: z.object({ projectId: z.string(), docId: z.string() }) },
    responses: {
      200: {
        description: 'Dokumen berhasil diproses ulang',
        content: { 'application/json': { schema: skemaDetailDokumenDto } },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
      404: responGalat[404],
      429: responGalat[429],
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/projects/{projectId}/documents/{docId}',
    tags: ['Dokumen'],
    summary: 'Hapus dokumen pendukung beserta seluruh potongan dan berkas fisiknya',
    security: [{ cookieSesi: [], csrfHeader: [] }],
    request: { params: z.object({ projectId: z.string(), docId: z.string() }) },
    responses: {
      204: { description: 'Dokumen berhasil dihapus' },
      401: responGalat[401],
      403: responGalat[403],
      404: responGalat[404],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/projects/{projectId}/ask',
    tags: ['Proyek'],
    summary: 'Tanya jawab konteks proyek berdasarkan segmen terindeks beserta sitasi bukti',
    security: [{ cookieSesi: [], csrfHeader: [] }],
    request: {
      params: z.object({ projectId: z.string() }),
      body: {
        content: {
          'application/json': { schema: skemaTanyaProyekInput },
        },
      },
    },
    responses: {
      200: {
        description: 'Ringkasan jawaban dan daftar sitasi segmen terkait',
        content: {
          'application/json': { schema: skemaTanyaProyekRespon },
        },
      },
      400: responGalat[400],
      401: responGalat[401],
      403: responGalat[403],
      404: responGalat[404],
      429: responGalat[429],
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
