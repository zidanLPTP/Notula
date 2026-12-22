import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ModalAksesibel } from './ModalAksesibel.js';

describe('ModalAksesibel', () => {
  it('tidak merender dialog saat terbuka=false', () => {
    render(
      <ModalAksesibel terbuka={false} judul="Judul Uji" onTutup={vi.fn()}>
        <p>Isi modal</p>
      </ModalAksesibel>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('merender dialog native open dan menutup lewat Escape maupun klik backdrop', () => {
    const onTutup = vi.fn();
    render(
      <ModalAksesibel terbuka judul="Konfirmasi Hapus" onTutup={onTutup}>
        <p>Yakin ingin melanjutkan?</p>
      </ModalAksesibel>,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog).toHaveAttribute('open');
    expect(screen.getByText('Yakin ingin melanjutkan?')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onTutup).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Tutup dialog' }));
    expect(onTutup).toHaveBeenCalledTimes(2);
  });
});
