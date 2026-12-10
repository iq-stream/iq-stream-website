import { getCollection, type CollectionEntry } from 'astro:content';
import { PAGES } from '../consts/site';

export type Post = CollectionEntry<'blog'>;

/** Every article, the most recent first. */
export const getPosts = async () =>
  (await getCollection('blog')).sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

/** "iq-stream-1-0-release" → "/blog/iq-stream-1-0-release/" */
export const postPath = (post: Post) => `${PAGES.blog}${post.id}/`;

/** Minutes to read the article at 220 words a minute, its code included. */
export const readingMinutes = (post: Post) =>
  Math.max(1, Math.round((post.body ?? '').split(/\s+/).filter(Boolean).length / 220));
