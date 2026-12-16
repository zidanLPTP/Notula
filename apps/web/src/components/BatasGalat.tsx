import { Component, type ErrorInfo, type ReactNode } from 'react';
import { TEKS_UI } from '../strings/id.js';
import { AnimasiLottie } from './AnimasiLottie.js';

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
        <div
          role="alert"
          className="mx-auto my-12 max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center"
        >
          <AnimasiLottie jenis="bingung" label={TEKS_UI.galat.batasGalatJudul} />
          <h2 className="mt-4 text-lg font-semibold text-[var(--text)]">
            {TEKS_UI.galat.batasGalatJudul}
          </h2>
          <p className="mt-2 text-sm text-[var(--text-muted)]">{TEKS_UI.galat.batasGalatIsi}</p>
          <button
            type="button"
            onClick={() => this.setState({ terjadiGalat: false })}
            className="mt-5 inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
          >
            {TEKS_UI.galat.cobaLagi}
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
