import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type TemaNotula = 'light' | 'dark';

interface KonteksTemaNilai {
  tema: TemaNotula;
  gantiTema: () => void;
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

  const gantiTema = () => setTema((lama) => (lama === 'light' ? 'dark' : 'light'));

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
