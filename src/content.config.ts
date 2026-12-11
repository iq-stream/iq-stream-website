import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * The blog: one folder per article, src/content/blog/<slug>/, holding index.md and its cover image. The folder's
 * name is the article's URL, /blog/<slug>/.
 */
const blog = defineCollection({
  loader: glob({
    base: './src/content/blog',
    pattern: '*/index.md',
    generateId: ({ entry }) => entry.replace(/\/index\.md$/, ''),
  }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      /** One or two sentences: the search result snippet, the social card and the text of the article's card. */
      description: z.string(),
      /** The publication date, YYYY-MM-DD. Articles are listed by it, the most recent first. */
      date: z.coerce.date(),
      /** Who wrote the article: shown under its title, and named in its structured data. */
      author: z.string(),
      /** A path relative to index.md, such as ./cover.png. 2:1 fits the article page and the social card. */
      cover: image(),
      /** What the cover shows, for screen readers and social cards. */
      coverAlt: z.string().optional(),
    }),
});

export const collections = { blog };
