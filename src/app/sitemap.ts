import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';
import { caseStudies } from '@/lib/case-studies';
import { cv } from '@/lib/cv';

type IndexableRoute = {
  path: string;
  priority: number;
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  /** Only where the date is genuinely known. See the note in sitemap(). */
  lastModified?: string;
};

/*
 * Every indexable route.
 */
const STATIC_ROUTES: IndexableRoute[] = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/work', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/about', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/lab', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/contact', priority: 0.7, changeFrequency: 'yearly' },
  { path: '/off-the-clock', priority: 0.4, changeFrequency: 'monthly' },
  /* Indexed on purpose: "Berktan Solmaz CV" is a query a recruiter types. */
  { path: '/cv', priority: 0.9, changeFrequency: 'monthly', lastModified: cv.updatedIso },
  { path: '/privacy', priority: 0.2, changeFrequency: 'yearly' },
];

export default function sitemap(): MetadataRoute.Sitemap {
  /*
   * lastmod only where it is true. It used to be the build time on every URL,
   * so every deploy claimed every page had changed; Google learns to ignore a
   * lastmod that lies, which costs the one page where it matters. /cv carries
   * the date of the CV it transcribes, the rest omit it.
   */

  /* Derived from the case study list rather than written out, so adding a
     study can never leave its page missing from the sitemap. */
  const studyRoutes: IndexableRoute[] = caseStudies.map((study) => ({
    path: `/work/${study.slug}`,
    priority: 0.8,
    changeFrequency: 'monthly',
  }));

  return [...STATIC_ROUTES, ...studyRoutes].map((route) => ({
    url: new URL(route.path, SITE_URL).toString(),
    ...(route.lastModified ? { lastModified: route.lastModified } : {}),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
