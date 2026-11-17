import type { MetadataRoute } from 'next';
import { ROBOTS_INDEXABLE, SITE_URL } from '../scripts/lib/site.mjs';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  if (!ROBOTS_INDEXABLE) return { rules: { userAgent: '*', disallow: '/' } };
  return { rules: { userAgent: '*', allow: '/' }, sitemap: `${SITE_URL}/sitemap.xml` };
}
