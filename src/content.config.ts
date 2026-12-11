import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import path from 'node:path';

const contentDir = path.resolve(process.env.CONTENT_DIR ?? './content');

// Drafts are read ONLY by `npm run dev:drafts`. A production build
// (`astro build`, NODE_ENV=production) never looks at draft/, even if the
// folder exists and SHOW_DRAFTS is set.
export const SHOW_DRAFTS = process.env.SHOW_DRAFTS === '1' && process.env.NODE_ENV !== 'production';

const posts = defineCollection({
  loader: glob({
    base: contentDir,
    pattern: SHOW_DRAFTS ? '{published,draft}/**/*.md' : 'published/**/*.md',
    // Keep the file path as id (e.g. "published/2026-12-11-foo/index") so a
    // draft and a published post may share a slug without clashing.
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  // Every post must have this metadata, or the build fails with a message
  // naming the file and the field.
  schema: ({ image }) =>
    z.object({
      title: z.string().min(5).max(110),
      // Google shows ~155 characters in search results.
      description: z.string().min(50).max(300),
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      // URL path: https://blog.schwartzdaniel.com/<slug>/
      // Defaults to the folder name without a leading YYYY-MM-DD-.
      slug: z
        .string()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase letters, digits and dashes only')
        .optional(),
      categories: z.array(z.string()).min(1),
      tags: z.array(z.string()).default([]),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      // Set when the post was first published somewhere else.
      canonical: z.url().optional(),
      // Keep the page out of search engines (still published).
      noindex: z.boolean().default(false),
    }),
});

export const collections = { posts };
