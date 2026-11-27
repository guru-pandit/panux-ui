import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TAGLINE } from '../scripts/lib/site.mjs';
import { alt, contentType, dynamic, size } from './opengraph-image';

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
});
