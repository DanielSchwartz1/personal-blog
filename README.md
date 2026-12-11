# blog.schwartzdaniel.com

The code behind [blog.schwartzdaniel.com](https://blog.schwartzdaniel.com): an
[Astro](https://astro.build) static site served by unprivileged nginx on k3s.

This public repo contains **no posts**. Posts, drafts and the portrait live in a
private Forgejo repo (`personal-blog-content`), which also builds and pushes the image.

```
 private Forgejo repo                  public GitHub repo (this one)
 ├── published/   ─┐                   ├── src/          (layouts, pages, styles)
 ├── draft/        │ never leaves      ├── Dockerfile    (Astro build -> nginx)
 ├── about/        │ Forgejo           ├── helm-chart/
 └── .forgejo/workflows/build.yml      └── argocd/application.yaml
        │
        │ on push: clone this repo, copy ONLY published/ into content/,
        │ docker build, push harbor.schwartzdaniel.de/private/personal-blog:latest
        ▼
 Harbor ──► ArgoCD Image Updater (digest) ──► redeploy in portfolio-prod
```

## Local development

```bash
npm install
# point ./content at your clone of the private content repo (git-ignored)
ln -s ../blog.schwartzdaniel.com-forgejo-content content

npm start              # published posts, http://<server-ip>:4321 (reachable from your LAN)
npm run start:drafts   # same, plus drafts marked "Draft"
npm run start:bg       # with drafts, in the background (terminal stays free)
npm run status         # is a background server running?
npm run logs           # follow its log output
npm run stop           # stop the background server

npm run preview        # production build (no drafts) served exactly as it will go live
npm run build          # production build into dist/ (never includes drafts)
npm run check          # type-check
```

If `npm` is not found (Node comes from nvm, which only an interactive bash
loads), use the wrapper script instead. It loads nvm by itself:

```bash
./scripts/server.sh start    # background, with drafts, http://<server-ip>:4321
./scripts/server.sh stop
./scripts/server.sh status
./scripts/server.sh logs
```

The `start` servers reload the page automatically when you save a post or
change the code. `npm run dev` / `dev:drafts` do the same, but only on localhost.
Astro runs only one dev server per project: `npm run stop` first if it says
one is already running.

Instead of the symlink you can set `CONTENT_DIR=/path/to/content-repo`.

The portrait is `about/portrait.jpg` in the private content repo, read through
the same `content` symlink (the pipeline copies `about/` along with
`published/`). Without it, a "DS" monogram is shown. Its circle crop (focal
point and zoom) is set in `src/config.ts` → `portrait`.

## Writing a post

One folder per post, images next to `index.md`:

```
draft/2026-12-11-my-new-post/
├── index.md
└── diagram.png
```

```yaml
---
title: "My new post"                    # required, 5–110 chars; aim for < 60 for Google
description: "One or two sentences…"     # required, 50–300 chars; Google shows ~155
date: 2026-12-11                         # required
updated: 2026-12-20                      # optional, shown as "Updated …"
slug: my-new-post                        # optional, default: folder name without the date
categories: ["Kubernetes"]               # required, at least one
tags: ["k3s", "argocd"]                  # optional, used for meta keywords / article:tag
cover: "./cover.jpg"                     # optional, also the link-preview image
coverAlt: "What the image shows"
canonical: "https://…"                   # optional, if first published elsewhere
noindex: false                           # optional, keep out of search engines
---
```

A missing or invalid field fails the build with the file and field name.
To publish: move the folder from `draft/` to `published/`, commit, push.

## What is generated for search engines

- `<title>`, meta description, canonical URL, `robots`
- Open Graph + Twitter card (cover image resized to 1200px, or `public/og-default.png`)
- JSON-LD: `BlogPosting` per post, `Blog` + `Person` on the home page, `CollectionPage` per category
- `/sitemap-index.xml`, `/robots.txt`, `/rss.xml`
- Same URLs as the old WordPress blog (`/<slug>/`, `/category/<name>/`); old
  `/feed/`, `/tag/…`, `/author/…`, `/page/N/` URLs are redirected in `nginx/default.conf`

## Deployment (one-time setup)

1. Push this repo to `github.com/DanielSchwartz1/personal-blog` (public).
2. The blog runs in `portfolio-prod`, next to the main page and the photo site;
   the namespace and `harbor-pull-secret` already exist there.
3. `kubectl apply -f argocd/application.yaml`
4. Push the content repo to Forgejo with the secrets listed in its README; the
   first pipeline run pushes the image.
5. Point the DNS record of `blog.schwartzdaniel.com` at the cluster ingress.
   cert-manager issues the certificate.
6. Add the site in Google Search Console and submit `/sitemap-index.xml`.

Changes to this repo do not trigger a build: run the content repo's workflow
manually (Actions → Build and Push Blog → Run workflow).

## WordPress import

`scripts/import-wordpress.mjs` converted the WordPress export into post folders
(already done; kept for reference):

```bash
node scripts/import-wordpress.mjs export.xml ../blog.schwartzdaniel.com-forgejo-content/published
```

`scripts/make-og-image.mjs` regenerates `public/og-default.png`.
