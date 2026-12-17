import { Component, type ErrorInfo, type ReactNode } from 'react';
import { TEKS_UI } from '../strings/id.js';
import { ResponStatus } from './ilustrasi/ResponStatus.js';

interface PropsBatasGalat {
  children: ReactNode;
}

interface StateBatasGalat {
  terjadiGalat: boolean;
}

export class BatasGalat extends Component<PropsBatasGalat, StateBatasGalat> {
  state: StateBatasGalat = { terjadiGalat: false };

  static getDerivedStateFromError(): StateBatasGalat {
    return { terjadiGalat: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    console.error('[ui] BatasGalat menangkap kesalahan render:', error.message);
  }

  render() {
    if (this.state.terjadiGalat) {
      return (
        <div role="alert" className="mx-auto my-12 px-4">
          <ResponStatus
            status="500"
            judul={TEKS_UI.galat.batasGalatJudul}
            deskripsi={TEKS_UI.galat.batasGalatIsi}
          >
            <button
              type="button"
              onClick={() => this.setState({ terjadiGalat: false })}
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
            >
              {TEKS_UI.galat.cobaLagi}
            </button>
          </ResponStatus>
        </div>
      );
    }

    return this.props.children;
  }
}
