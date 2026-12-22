import { render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { tentukanMetaRute, useMetaRute } from './useMetaRute.js';

function UjiMeta({ pathname }: { pathname: string }) {
  useMetaRute(pathname);
  return null;
}

describe('useMetaRute', () => {
  afterEach(() => {
    document.head.querySelectorAll('meta[name="robots"], meta[name="description"], link[rel="canonical"]').forEach((n) => n.remove());
  });

  it('mengembalikan index, follow untuk rute publik / dan /privacy termasuk garis miring akhir ganda', () => {
    expect(tentukanMetaRute('/').robots).toBe('index, follow');
    expect(tentukanMetaRute('/privacy').robots).toBe('index, follow');
    expect(tentukanMetaRute('/privacy/').robots).toBe('index, follow');
    expect(tentukanMetaRute('/privacy///').robots).toBe('index, follow');
  });

  it('mengembalikan noindex, nofollow untuk rute privat, auth, dan berbagi tamu', () => {
    expect(tentukanMetaRute('/board').robots).toBe('noindex, nofollow');
    expect(tentukanMetaRute('/share/abc').robots).toBe('noindex, nofollow');
    expect(tentukanMetaRute('/s/token-rahasia').robots).toBe('noindex, nofollow');
    expect(tentukanMetaRute('/login').robots).toBe('noindex, nofollow');
    expect(tentukanMetaRute('/forgot-password').robots).toBe('noindex, nofollow');
    expect(tentukanMetaRute('/reset-password').robots).toBe('noindex, nofollow');
    expect(tentukanMetaRute('/verify-email').robots).toBe('noindex, nofollow');
  });

  it('memperbarui document.title dan meta robots pada DOM', () => {
    const { rerender } = render(<UjiMeta pathname="/privacy" />);
    expect(document.title).toContain('Privasi');
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('index, follow');

    rerender(<UjiMeta pathname="/board" />);
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
  });
});
