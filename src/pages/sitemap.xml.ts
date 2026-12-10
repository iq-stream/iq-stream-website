import type { APIRoute } from 'astro';
import { PAGES } from '../consts/site';
import { getPosts, postPath } from '../utils/blog';

// /sitemap.xml, as specified at sitemaps.org: every page in PAGES and every blog article, for search engines.

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts();
  const urls = [...Object.values(PAGES), ...posts.map(postPath)]
    .map((path) => `  <url><loc>${new URL(path, site).href}</loc></url>`)
    .join('\n');

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
