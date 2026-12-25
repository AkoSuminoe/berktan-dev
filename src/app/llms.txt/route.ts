import { siteConfig, isProfileLink } from '@/lib/site-config';
import { cv } from '@/lib/cv';
import { faq } from '@/lib/faq';
import { caseStudies } from '@/lib/case-studies';
import { SITE_URL } from '@/lib/seo';

/*
 * /llms.txt: a plain-text briefing for AI answer engines, in the llmstxt.org
 * shape (H1, blockquote summary, then sections of links).
 *
 * Generated from the same data the pages render, never written by hand, so it
 * cannot drift from them. Static: it is rebuilt on every deploy, which is the
 * only time its inputs change. The mobile number is absent for the same reason
 * it is absent from /cv.
 */
export const dynamic = 'force-static';

function absolute(path: string): string {
  return new URL(path, SITE_URL).toString();
}

export function GET() {
  const current = cv.experience.filter((role) => role.end === null);

  const lines = [
    `# ${siteConfig.fullName} (${cv.name})`,
    '',
    `> ${siteConfig.bio}`,
    '',
    `Looking for: graduate software engineering roles in London from ${siteConfig.graduationYear}, backend and cloud first.`,
    `Location: ${siteConfig.location}. Contact: ${siteConfig.email}.`,
    '',
    '## Now',
    ...current.map((role) => `- ${role.role}, ${role.company} (${role.period})`),
    '',
    '## Skills',
    ...cv.skills.map((group) => `- ${group.label}: ${group.skills.map((s) => s.label).join(', ')}`),
    '',
    '## Pages',
    `- [CV](${absolute('/cv')}): the full CV as a page`,
    `- [CV as PDF](${absolute(cv.pdfPath)}): one page, updated ${cv.updated}`,
    `- [About](${absolute('/about')}): experience, education, skills and answers for hiring teams`,
    `- [Lab](${absolute('/lab')}): live demos`,
    `- [Contact](${absolute('/contact')}): contact form`,
    `- [Selected work](${absolute('/work')}): case studies and public GitHub repositories`,
    ...caseStudies.map(
      (study) => `- [${study.name}](${absolute(`/work/${study.slug}`)}): ${study.tagline}`
    ),
    '',
    '## Questions hiring teams ask',
    // The last one only makes sense on the page it points around.
    ...faq
      .filter((item) => item.id !== 'process')
      .flatMap((item) => ['', `### ${item.question}`, item.answer]),
    '',
    '## Profiles',
    ...siteConfig.socialLinks
      .filter((link) => isProfileLink(link.href))
      .map((link) => `- [${link.label}](${link.href})`),
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
