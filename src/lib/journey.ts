/*
 * The road so far, for the scene on /about. Every line is already on the CV
 * (src/lib/cv.ts) or in site-config.ts; change it there first. The CV names
 * the country for Volinor and not the city, so this does too.
 */
export type Stop = { id: string; place: string; when: string; title: string; text: string };

export const journey: Stop[] = [
  {
    id: 'first-job',
    place: 'Turkey',
    when: 'May 2024',
    title: 'A first software job.',
    text: 'I join Volinor for the summer, write the documentation for its projects and help a team of ten with requirements and testing.',
  },
  {
    id: 'westminster',
    place: 'London',
    when: '2024',
    title: 'Then a new city.',
    text: 'I start BEng Software Engineering at the University of Westminster.',
  },
  {
    id: 'shop',
    place: 'London',
    when: 'March 2025',
    title: 'Behind a till.',
    text: 'A few months as a customer assistant at Waitrose, alongside the degree.',
  },
  {
    id: 'backend',
    place: 'Turkey',
    when: 'June 2026',
    title: 'Back, this time for the backend.',
    text: 'I write around 90% of the Django behind volinor.com, first on-site and then remotely.',
  },
  {
    id: 'tokyo',
    place: 'Tokyo',
    when: 'September 2026',
    title: 'Other people’s offices.',
    text: 'Company visits and alumni in Japan with Westminster Working Cultures.',
  },
  {
    id: 'hydroponics',
    place: 'London',
    when: 'October 2026',
    title: 'We win a hackathon, and it turns into a job.',
    text: 'First place as a team with a hydroponic design. I am now paid part-time to turn it into a working prototype.',
  },
  {
    id: 'next',
    place: 'London',
    when: 'Summer 2027',
    title: 'Next stop.',
    text: 'I graduate, and I am looking for a graduate software role here.',
  },
];
