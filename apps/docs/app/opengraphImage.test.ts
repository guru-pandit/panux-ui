import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TAGLINE } from '../scripts/lib/site.mjs';
import { alt, contentType, dynamic, size } from './opengraph-image';
import { CANVAS, MUTED, PINK, TEAL, TEXT } from './ogPalette';

/**
 * The image is rendered once at build time (`dynamic = 'force-static'`). These
 * checks pin the metadata exports Next reads for the `og:image` tags; the build
 * output itself is verified by fetching `/opengraph-image` after `next build`.
 */
describe('opengraph-image', () => {
  it('exports a 1200x630 PNG with alt text built from the tagline', () => {
    expect(size).toEqual({ width: 1200, height: 630 });
    expect(contentType).toBe('image/png');
    expect(alt).toContain(TAGLINE);
    expect(dynamic).toBe('force-static');
  });

  it('reads a mark that exists in public/brand', () => {
    const bytes = readFileSync(resolve(process.cwd(), 'public/brand/logo-mark.png'));
    expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  });

  describe('palette constants', () => {
    const tokens = readFileSync(
      resolve(process.cwd(), '..', '..', 'packages', 'tokens', 'dist', 'index.css'),
      'utf8',
    );
    // The light-mode block: from the light selector to the dark one.
    const light = tokens.slice(
      tokens.indexOf('.panux-ui-theme[data-theme=light]'),
      tokens.indexOf('.panux-ui-theme[data-theme=dark]'),
    );
    const token = (name: string) =>
      new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(light)?.[1]?.toUpperCase();

    it.each([
      ['CANVAS', CANVAS, '--panux-bg-canvas'],
      ['TEXT', TEXT, '--panux-fg-default'],
      ['MUTED', MUTED, '--panux-fg-muted'],
      ['TEAL', TEAL, '--panux-accent-solid'],
    ])('%s equals the light-mode value of %s', (_label, value, name) => {
      expect(token(name), name).toBeDefined();
      expect(value.toUpperCase()).toBe(token(name));
    });

    it('PINK equals the landing page blob colour', () => {
      const css = readFileSync(resolve(process.cwd(), 'app/_landing/landing.module.css'), 'utf8');
      const blob = /--docs-brand-blob:\s*(#[0-9a-fA-F]{6})/.exec(css)?.[1];
      expect(blob).toBeDefined();
      expect(PINK.toUpperCase()).toBe(blob?.toUpperCase());
    });
  });
});
