import { describe, expect, it, vi } from 'vitest';
import {
  REPO_PUBLIC,
  ROBOTS_INDEXABLE,
  SITE_URL,
  SUBLINE,
  TAGLINE,
} from '../scripts/lib/site.mjs';
// The real loader pulls in the compiled MDX collection, which vitest cannot parse.
vi.mock('../lib/source', () => ({
  source: { getPages: () => [{ url: '/docs' }, { url: '/docs/get-started' }] },
}));

import robots from './robots';
import sitemap from './sitemap';

describe('site constants', () => {
  it('holds the single-source copy and the pre-launch switches', () => {
    expect(TAGLINE).toBe('The container for your interface.');
    expect(SUBLINE).toBe('Components that own their state and expose a contract you can lint.');
    expect(SITE_URL).toBe('https://panux-ui.vercel.app');
    expect(REPO_PUBLIC).toBe(false);
    expect(ROBOTS_INDEXABLE).toBe(false);
  });
});

describe('robots', () => {
  it('disallows everything while ROBOTS_INDEXABLE is false', () => {
    expect(robots()).toEqual({ rules: { userAgent: '*', disallow: '/' } });
  });
});

describe('sitemap', () => {
  it('lists the landing page and the docs pages as absolute URLs', () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain(`${SITE_URL}/`);
    expect(urls).toContain(`${SITE_URL}/docs/get-started`);
    expect(urls.every((url) => url.startsWith(`${SITE_URL}/`))).toBe(true);
  });
});
