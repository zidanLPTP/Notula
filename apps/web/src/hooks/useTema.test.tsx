import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { PenyediaTema, useTema } from './useTema.js';

function UjiTema() {
  const { tema, gantiTema } = useTema();
  return (
    <button type="button" onClick={(e) => gantiTema(e.currentTarget)}>
      Tema: {tema}
    </button>
  );
}

describe('useTema', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it('memasang dataset.theme bawaan light dan mengubah ke dark lalu kembali ke light', () => {
    render(
      <PenyediaTema>
        <UjiTema />
      </PenyediaTema>,
    );

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('notula-tema')).toBe('light');
    expect(screen.getByRole('button', { name: 'Tema: light' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button'));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('notula-tema')).toBe('dark');
    expect(screen.getByRole('button', { name: 'Tema: dark' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button'));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('notula-tema')).toBe('light');
  });
});
