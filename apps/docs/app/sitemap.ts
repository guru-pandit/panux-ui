import type { MetadataRoute } from 'next';
import { SITE_URL } from '../scripts/lib/site.mjs';
import { source } from '../lib/source';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ['/', ...source.getPages().map((page) => page.url)];
  return paths.map((path) => ({ url: `${SITE_URL}${path}` }));
}
