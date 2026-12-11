import { getCollection, type CollectionEntry } from 'astro:content';
import { SITE } from '../config';

export type Post = CollectionEntry<'posts'> & {
  slug: string;
  isDraft: boolean;
  readingMinutes: number;
};

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function slugFor(entry: CollectionEntry<'posts'>): string {
  if (entry.data.slug) return entry.data.slug;
  // "published/2026-12-11-my-post/index" -> "my-post"
  const parts = entry.id.split('/');
  const name = parts.at(-1) === 'index' ? parts.at(-2)! : parts.at(-1)!;
  return slugify(name.replace(/^\d{4}-\d{2}-\d{2}-/, ''));
}

let cache: Post[] | undefined;

/** All posts, newest first. Drafts only appear in `npm run dev:drafts`. */
export async function getPosts(): Promise<Post[]> {
  if (cache) return cache;
  const entries = await getCollection('posts');
  const posts = entries.map((e) => ({
    ...e,
    slug: slugFor(e),
    isDraft: e.id.startsWith('draft/'),
    readingMinutes: Math.max(1, Math.round((e.body ?? '').split(/\s+/).length / 220)),
  }));

  const seen = new Map<string, string>();
  for (const p of posts) {
    if (seen.has(p.slug)) {
      throw new Error(`Two posts use the slug "${p.slug}": ${seen.get(p.slug)} and ${p.id}`);
    }
    seen.set(p.slug, p.id);
  }

  cache = posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
  return cache;
}

export type Category = { name: string; slug: string; count: number };

export function getCategories(posts: Post[]): Category[] {
  const map = new Map<string, Category>();
  for (const p of posts) {
    for (const name of p.data.categories) {
      const slug = slugify(name);
      const c = map.get(slug) ?? { name, slug, count: 0 };
      c.count++;
      map.set(slug, c);
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function groupByYear(posts: Post[]): [number, Post[]][] {
  const map = new Map<number, Post[]>();
  for (const p of posts) {
    const y = p.data.date.getUTCFullYear();
    map.set(y, [...(map.get(y) ?? []), p]);
  }
  return [...map.entries()];
}

export const formatDate = (d: Date, style: 'short' | 'long' = 'long') =>
  d.toLocaleDateString(SITE.locale, {
    timeZone: 'UTC',
    ...(style === 'short' ? { month: 'short', day: 'numeric' } : { year: 'numeric', month: 'long', day: 'numeric' }),
  });

export const isoDate = (d: Date) => d.toISOString().slice(0, 10);
