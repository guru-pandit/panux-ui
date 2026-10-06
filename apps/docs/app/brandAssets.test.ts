import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The favicon set uses Next's file conventions (`app/icon.png`,
 * `app/apple-icon.png`, `app/favicon.ico`), which Next links automatically, so
 * nothing in the source references them. These checks read the files' own
 * headers so a missing or wrongly sized icon fails here instead of silently
 * shipping a default tab icon. Vitest runs with `apps/docs` as the working
 * directory.
 */
const file = (relative: string) => resolve(process.cwd(), relative);

function pngSize(relative: string) {
  const bytes = readFileSync(file(relative));
  expect(bytes.subarray(0, 8).toString('hex'), `${relative} is a PNG`).toBe('89504e470d0a1a0a');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('brand assets and favicon set', () => {
  it('app/icon.png is a square 256px PNG', () => {
    expect(pngSize('app/icon.png')).toEqual({ width: 256, height: 256 });
  });

  it('app/apple-icon.png is a 180px square PNG', () => {
    expect(pngSize('app/apple-icon.png')).toEqual({ width: 180, height: 180 });
  });

  it('app/favicon.ico is an ICO holding 16, 32, 48 and 64px images', () => {
    const bytes = readFileSync(file('app/favicon.ico'));
    expect(bytes.readUInt16LE(0)).toBe(0); // reserved
    expect(bytes.readUInt16LE(2)).toBe(1); // type: icon
    const count = bytes.readUInt16LE(4);
    const sizes = Array.from({ length: count }, (_, i) => bytes[6 + i * 16] || 256).sort(
      (a, b) => a - b,
    );
    expect(sizes).toEqual([16, 32, 48, 64]);
  });

  it('public/brand/logo-mark.png is the 512px square mark used by the nav and home page', () => {
    expect(pngSize('public/brand/logo-mark.png')).toEqual({ width: 512, height: 512 });
  });

  it('keeps the original brand sources under public/brand', () => {
    for (const name of [
      'logo.png',
      'logo_transparent.png',
      'logo_with_name.png',
      'logo_with_name_transparent.png',
      'logo_with_white_name_transparent.png',
    ]) {
      expect(existsSync(file(`public/brand/${name}`)), name).toBe(true);
    }
  });
});
