// Markdown code blocks, coloured by highlight.js at build time. Astro's Markdown processor, Sätteri, runs this plugin
// on every <pre>; lowlight, highlight.js with a syntax tree for output instead of an HTML string, puts the hljs-*
// classes on the tokens. Pages ship the classes, styled in components/blog/Prose.astro, and no script.
import type { ElementContent } from 'hast';
import type { HastPluginDefinition } from 'satteri';
import { common, createLowlight } from 'lowlight';

const lowlight = createLowlight(common);

// highlight.js has no grammar for .env files: INI reads their comments and KEY=value lines.
lowlight.registerAlias({ ini: ['dotenv', 'env'] });

export const highlightJs: HastPluginDefinition = {
  name: 'highlight.js',
  element: {
    filter: ['pre'],
    visit(pre, ctx) {
      const code = pre.children.find((child) => child.type === 'element' && child.tagName === 'code');
      if (code?.type !== 'element') return;

      // ```bash gives the <code> the class language-bash.
      const classes = Array.isArray(code.properties.className) ? code.properties.className : [];
      const lang = classes.map(String).find((name) => name.startsWith('language-'))?.slice('language-'.length);

      // No language, or one highlight.js lacks: the block stays as written, uncoloured.
      if (!lang || !lowlight.registered(lang)) return;

      const tokens = lowlight.highlight(lang, ctx.textContent(code).replace(/\n$/, ''));

      return {
        type: 'element',
        tagName: 'pre',
        properties: {},
        children: [
          {
            type: 'element',
            tagName: 'code',
            properties: { className: ['hljs', `language-${lang}`] },
            children: tokens.children.filter((node): node is ElementContent => node.type !== 'doctype'),
          },
        ],
      };
    },
  },
};
