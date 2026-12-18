import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { jalankanTransisiTemaTinta } from '../lib/transisi-tema.js';

type TemaNotula = 'light' | 'dark';

interface KonteksTemaNilai {
  tema: TemaNotula;
  gantiTema: (asalEl?: HTMLElement | null) => void;
  setelTema: (temaBaru: TemaNotula) => void;
}

const KUNCI_PENYIMPANAN_TEMA = 'notula-tema';
const KonteksTema = createContext<KonteksTemaNilai | null>(null);

function bacaTemaAwal(): TemaNotula {
  if (typeof window === 'undefined') return 'light';
  const tersimpan = window.localStorage.getItem(KUNCI_PENYIMPANAN_TEMA);
  return tersimpan === 'dark' ? 'dark' : 'light';
}

export function PenyediaTema({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<TemaNotula>(bacaTemaAwal);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', tema);
    window.localStorage.setItem(KUNCI_PENYIMPANAN_TEMA, tema);
  }, [tema]);

  const gantiTema = (asalEl?: HTMLElement | null) => {
    const temaBaru: TemaNotula = tema === 'light' ? 'dark' : 'light';
    jalankanTransisiTemaTinta({
      asalEl,
      ubahTema: () => {
        document.documentElement.setAttribute('data-theme', temaBaru);
        window.localStorage.setItem(KUNCI_PENYIMPANAN_TEMA, temaBaru);
        setTema(temaBaru);
      },
    });
  };

  return (
    <KonteksTema.Provider value={{ tema, gantiTema, setelTema: setTema }}>
      {children}
    </KonteksTema.Provider>
  );
}

export function useTema(): KonteksTemaNilai {
  const nilai = useContext(KonteksTema);
  if (!nilai) {
    return {
      tema: 'light',
      gantiTema: () => {},
      setelTema: () => {},
    };
  }
  return nilai;
}
