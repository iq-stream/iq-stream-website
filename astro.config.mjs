// @ts-check
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { externalLinks } from './src/markdown/external-links.ts';
import { highlightJs } from './src/markdown/highlight.ts';

export default defineConfig({
  site: 'https://iq-stream.dev',
  // Not the default _astro/: Vercel's Astro preset marks every response under /_astro/ immutable for a year,
  // 404s included, so a browser that asks for a new file mid-deploy keeps the 404. vercel.json caches /_assets/
  // for a year only when the file exists.
  build: { assets: '_assets' },
  // A parent's scoped styles reach a child component through its `class` prop.
  scopedStyleStrategy: 'class',
  markdown: {
    // Code blocks in Markdown are coloured by highlight.js (src/markdown/highlight.ts), not Astro's Shiki.
    syntaxHighlight: false,
    processor: satteri({ hastPlugins: [highlightJs, externalLinks] }),
  },
  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          // Breakpoint mixins are available in every <style lang="scss"> block.
          loadPaths: [fileURLToPath(new URL('./src/styles', import.meta.url))],
          additionalData: '@use "breakpoints" as *;\n',
        },
      },
    },
  },
});
