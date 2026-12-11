// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import path from 'node:path';
import fs from 'node:fs';
import { SITE } from './src/config.ts';

// Posts are not part of this repo. CONTENT_DIR points at a folder with
// `published/` and `draft/` in it — by default ./content (git-ignored).
const contentDir = path.resolve(process.env.CONTENT_DIR ?? './content');

export default defineConfig({
  site: SITE.url,
  // Same URL shape as the old WordPress blog: /<slug>/
  trailingSlash: 'always',
  build: {
    format: 'directory',
    // External CSS files only, so the Content-Security-Policy needs no
    // inline styles from Astro itself.
    inlineStylesheets: 'never',
  },
  integrations: [sitemap()],
  markdown: {
    shikiConfig: {
      theme: 'github-light',
      wrap: false,
    },
  },
  vite: {
    server: {
      // Allow reading posts when ./content is a link to another folder.
      fs: { allow: ['.', fs.existsSync(contentDir) ? fs.realpathSync(contentDir) : contentDir] },
    },
  },
});
