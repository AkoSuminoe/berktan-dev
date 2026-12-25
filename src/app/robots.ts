import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

/*
 * Never disallow a page that has to stay out of the index: a crawler that
 * never fetches it never sees its `noindex`, so an inbound link can still put
 * a bare URL in the results. Leave it crawlable and out of the sitemap.
 *
 * /api/ is disallowed because it serves JSON that has nothing to rank and no
 * noindex header of its own. /cdn-cgi/ is Cloudflare's: it rewrites our mailto
 * links to a path under it that answers a crawler with a 404.
 */
const rules = { allow: '/', disallow: ['/api/', '/cdn-cgi/'] };

/*
 * The AI answer engines, by name. `*` already lets them in; naming them says it
 * is on purpose, and keeps them in if `*` is ever tightened. A crawler that
 * finds its own name ignores `*`, hence the same rules again.
 */
const AI_CRAWLERS = [
  // ChatGPT: search, a page somebody asks about, training.
  'OAI-SearchBot',
  'ChatGPT-User',
  'GPTBot',
  // Claude: the same three.
  'Claude-SearchBot',
  'Claude-User',
  'ClaudeBot',
  // Perplexity.
  'PerplexityBot',
  'Perplexity-User',
  // Gemini and Apple Intelligence. Google Search and Siri use `*`.
  'Google-Extended',
  'Applebot-Extended',
  // Copilot answers from Bing's index.
  'bingbot',
  // DuckDuckGo, Mistral, Meta, and Common Crawl, which many models read.
  'DuckAssistBot',
  'MistralAI-User',
  'meta-externalagent',
  'CCBot',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', ...rules },
      { userAgent: AI_CRAWLERS, ...rules },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
