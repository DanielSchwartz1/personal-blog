import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPosts } from '../lib/posts';
import { SITE } from '../config';

export async function GET(context: APIContext) {
  const posts = (await getPosts()).filter((p) => !p.isDraft);
  return rss({
    title: SITE.title,
    description: SITE.description,
    site: context.site ?? SITE.url,
    trailingSlash: true,
    items: posts.map((p) => ({
      title: p.data.title,
      description: p.data.description,
      pubDate: p.data.date,
      link: `/${p.slug}/`,
      categories: p.data.categories,
      author: SITE.author.name,
    })),
    customData: '<language>en-us</language>',
  });
}
