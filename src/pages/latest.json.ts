// The newest published posts as JSON, for the "Latest writing" section on
// schwartzdaniel.com. Drafts are never included. In production nginx adds
// the CORS header (nginx/default.conf); the header below covers `astro dev`.
import { getPosts } from '../lib/posts';
import { SITE } from '../config';

const COUNT = 3;

export async function GET() {
  const posts = (await getPosts()).filter((p) => !p.isDraft).slice(0, COUNT);
  const body = {
    blog: `${SITE.url}/`,
    posts: posts.map((p) => ({
      title: p.data.title,
      description: p.data.description,
      date: p.data.date.toISOString(),
      url: `${SITE.url}/${p.slug}/`,
      categories: p.data.categories,
    })),
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
