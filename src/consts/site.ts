export const SITE_NAME = 'IQ-Stream';

/** What the product is, in one sentence: for llms.txt and structured data. */
export const SITE_SUMMARY = `${SITE_NAME} is a streaming server built for one job: carrying the tokens of an LLM answer from your application backend to your users’ browsers, in real time, over Server-Sent Events.`;

/** The social preview card, served from public/. Keep the size in step with the file. */
export const COVER = {
  path: '/cover.png',
  type: 'image/png',
  width: 1450,
  height: 944,
  alt: 'IQ-Stream: Stream LLM tokens. Nothing else. Better than anything else. 3,500 concurrent agent runs and 148,272 events per second at peak on one vCPU, 0 events lost on reconnect.',
};

/**
 * This site's tracking script on our self-hosted Plausible (Railway project plausible-analytics), copied from the
 * site's installation page there: https://<plausible host>/js/pa-<site id>.js. Empty: the pages carry no analytics.
 */
export const ANALYTICS_SCRIPT = 'https://plausible-production-2301b020.up.railway.app/js/pa-nGl7O_MczM28neMxzKDY7.js';

/** The main call to action: a free account on the cloud console. */
export const GET_STARTED = {
  label: 'Get started for free',
  /** The header label on phones, where the full one does not fit beside the brand. */
  short: 'Get started',
  href: 'https://app.iq-stream.dev/register',
};

export const CONTACT = {
  label: 'Talk to us',
  href: 'https://form.typeform.com/to/Ba6XOU1t',
};

/** The article that explains why agent streaming needs a server of its own. */
export const ARTICLE = {
  title: 'Event Broadcasting vs. AI Agent Streaming',
  label: 'Read why they need different infrastructure',
  href: 'https://www.neuron-ai.dev/blog/event-broadcasting-vs-ai-agent-streaming/',
};

/** The open source server's repository. */
export const GITHUB = {
  label: 'Star on GitHub',
  href: 'https://github.com/iq-stream/iq-stream',
};

/**
 * The blog's email list: a Brevo form on Inspector SRL's account, with double opt-in. Brevo first emails a link to
 * confirm the address ("Yes, I'm in"), and adds the reader to the list only once it is clicked. These values come
 * from the form's embed code in Brevo: copy them again from there if the form is recreated.
 */
export const NEWSLETTER = {
  /** Where the form posts its fields: the form's own URL on Brevo. */
  action:
    'https://4ae37787.sibforms.com/serve/MUIFAOmU9TNpHETXVRwzPicQG6JkC4cr9OZtFTtkvx_6P3O4OE2v3hfBH-Zj2BbTXooWVXxiZUCli2mjDiEPaN4bZVSIUpaM216MaXk6315p-_Uo4GTgDkYs7DgU3RCY1uokEai5ngsIWveWwd0glw7MZwIVliIeQHEsPqZJNcheBFcVvmPq_H6IvWIjSEAKooBXATN_rKZ-KG_Q',
  /** The language the form was set up in on Brevo, sent with every signup. */
  locale: 'it',
};

/** The product's social profiles: linked from the footer and from the end of every article. */
export const SOCIAL = {
  linkedin: { label: 'LinkedIn', href: 'https://www.linkedin.com/company/iqstreamdev' },
  x: { label: 'X', handle: '@iqstreamdev', href: 'https://x.com/iqstreamdev' },
};

export const PAGES = {
  home: '/',
  performance: '/performance/',
  cloud: '/cloud-providers/',
  pricing: '/pricing/',
  blog: '/blog/',
};

export const NAV = [
  { href: PAGES.home, label: 'Home' },
  { href: PAGES.performance, label: 'Performance' },
  { href: PAGES.cloud, label: 'For cloud providers' },
  { href: PAGES.pricing, label: 'Pricing' },
  { href: PAGES.blog, label: 'Blog' },
];
