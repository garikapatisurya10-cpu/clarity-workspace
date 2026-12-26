import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..');

function hasPngMagic(filePath: string): boolean {
  const buf = readFileSync(filePath);
  return (
    buf.length > 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  );
}

describe('PWA & mobile app readiness', () => {
  it('provides valid PNG icons for iPhone (180px) and Android/Samsung (192px & 512px)', () => {
    expect(hasPngMagic(resolve(ROOT, 'public/apple-touch-icon.png'))).toBe(true);
    expect(hasPngMagic(resolve(ROOT, 'public/pwa-192.png'))).toBe(true);
    expect(hasPngMagic(resolve(ROOT, 'public/pwa-512.png'))).toBe(true);
  });

  it('configures iOS safe-area viewport and mobile web app meta tags in index.html', () => {
    const html = readFileSync(resolve(ROOT, 'index.html'), 'utf-8');
    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('apple-mobile-web-app-capable');
    expect(html).toContain('mobile-web-app-capable');
    expect(html).toContain('apple-touch-icon.png');
    expect(html).toContain('prefers-color-scheme: dark');
  });

  it('declares standalone PWA manifest with PNG icons in vite.config.ts', () => {
    const cfg = readFileSync(resolve(ROOT, 'vite.config.ts'), 'utf-8');
    expect(cfg).toContain("display: 'standalone'");
    expect(cfg).toContain("src: 'pwa-192.png'");
    expect(cfg).toContain("src: 'pwa-512.png'");
    expect(cfg).toContain("purpose: 'maskable'");
  });
});
