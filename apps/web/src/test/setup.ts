import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import React from 'react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
});

// Mock terpusat lottie-react karena lottie-web memanggil canvas.getContext yang tidak tersedia di jsdom.
function MockLottie({
  className,
  'aria-label': ariaLabel,
}: {
  className?: string;
  'aria-label'?: string;
}) {
  return React.createElement('div', {
    'data-testid': 'animasi-lottie-mock',
    className,
    role: ariaLabel ? 'img' : undefined,
    'aria-label': ariaLabel,
  });
}

vi.mock('lottie-react', () => ({
  Lottie: MockLottie,
  LottieLight: MockLottie,
  default: MockLottie,
}));
