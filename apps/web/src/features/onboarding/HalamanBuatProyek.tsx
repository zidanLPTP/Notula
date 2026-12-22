import { useNavigate } from 'react-router-dom';
import type { MasukanBuatProyek } from '@notula/shared';
import { AnimasiLottie } from '../../components/AnimasiLottie.js';
import { FormProyekRingkas } from '../../components/FormProyekRingkas.js';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { useBuatProyek, useDaftarProyek } from '../../hooks/useProyek.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanBuatProyek() {
  const navigasi = useNavigate();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const buatProyek = useBuatProyek();

  const tanganiSimpan = async (masukan: MasukanBuatProyek) => {
    const baru = await buatProyek.mutateAsync(masukan);
    void navigasi(`/projects/${baru.id}`);
  };

  const pesanGalat =
    buatProyek.error instanceof GalatApi
      ? buatProyek.error.message
      : buatProyek.error
        ? 'Gagal menyimpan proyek.'
        : null;

  return (
    <KerangkaSidebar daftarProyek={daftarProyek}>
      <div className="mx-auto max-w-xl rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7">
        <AnimasiLottie jenis="catatan" label={TEKS_UI.onboarding.judul} ukuran={72} />
        <h1 className="mt-3 text-center font-display text-2xl font-semibold">
          {TEKS_UI.beranda.modalTambahJudul}
        </h1>
        <div className="mt-6">
          <FormProyekRingkas
            sedangMengirim={buatProyek.isPending}
            pesanGalat={pesanGalat}
            onSimpan={tanganiSimpan}
          />
        </div>
      </div>
    </KerangkaSidebar>
  );
}
