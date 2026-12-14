// Links written in an article open in a new tab, so a reader never loses the article they were reading.
// Sätteri runs this plugin on every <a> the Markdown produced; in-page anchors (#section) are left alone,
// since they move within the page the reader is already on.
import type { HastPluginDefinition } from 'satteri';

export const externalLinks: HastPluginDefinition = {
  name: 'external-links',
  element: {
    filter: ['a'],
    visit(anchor, ctx) {
      const href = anchor.properties.href;
      if (typeof href !== 'string' || href.startsWith('#')) return;

      ctx.setProperty(anchor, 'target', '_blank');
      // noopener keeps the new tab from reaching back through window.opener; noreferrer hides where it came from.
      ctx.setProperty(anchor, 'rel', 'noopener noreferrer');
    },
  },
};
