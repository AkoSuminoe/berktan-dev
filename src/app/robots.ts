import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

/*
 * Never disallow a page that has to stay out of the index: a crawler that
 * never fetches it never sees its `noindex`, so an inbound link can still put
 * a bare URL in the results. Leave it crawlable and out of the sitemap.
 *
 * /api/ is disallowed because it serves JSON that has nothing to rank and no
 * noindex header of its own.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
