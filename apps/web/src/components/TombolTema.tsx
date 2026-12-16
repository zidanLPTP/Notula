import { Moon, Sun } from '@phosphor-icons/react';
import { useTema } from '../hooks/useTema.js';
import { TEKS_UI } from '../strings/id.js';

export function TombolTema() {
  const { tema, gantiTema } = useTema();
  const isGelap = tema === 'dark';

  return (
    <button
      type="button"
      onClick={gantiTema}
      aria-label={TEKS_UI.gantiTemaAria}
      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
    >
      {isGelap ? <Sun size={16} weight="regular" /> : <Moon size={16} weight="regular" />}
      <span>{isGelap ? TEKS_UI.temaTerang : TEKS_UI.temaGelap}</span>
    </button>
  );
}
