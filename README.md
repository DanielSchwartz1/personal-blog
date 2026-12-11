# blog.schwartzdaniel.com

The code behind [blog.schwartzdaniel.com](https://blog.schwartzdaniel.com): an
[Astro](https://astro.build) static site served by unprivileged nginx on k3s,
deployed with ArgoCD.

This repository contains the site code only. **Posts are not part of it**: they
are kept separately and placed in `./content/` at build time:

```
content/
├── published/   posts that are built and deployed
└── draft/       work in progress, never part of a production build
```

## Development

```bash
npm install
npm run dev          # published posts, http://localhost:4321
npm run dev:drafts   # published + draft posts, drafts marked "Draft"
npm run build        # production build into dist/ (never includes drafts)
npm run check        # type-check
```

`CONTENT_DIR` can point to a content folder somewhere else (default `./content`).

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
To publish a post, move its folder from `draft/` to `published/`.

## What is generated for search engines

- `<title>`, meta description, canonical URL, `robots`
- Open Graph + Twitter card (cover image resized to 1200px, or `public/og-default.png`)
- JSON-LD: `BlogPosting` per post, `Blog` + `Person` on the home page, `CollectionPage` per category
- `/sitemap-index.xml`, `/robots.txt`, `/rss.xml`, `/latest.json` (newest posts)
- Old WordPress URLs keep working: posts kept their `/<slug>/` path, and
  `/feed/`, `/tag/…`, `/author/…`, `/page/N/` are redirected in `nginx/default.conf`

## Deployment

- `Dockerfile`: Astro build stage, then unprivileged nginx (non-root, port 8080)
  with security headers and a Content-Security-Policy (`nginx/`)
- `helm-chart/`: Deployment (read-only root filesystem), Service, Ingress with cert-manager
- `argocd/application.yaml`: ArgoCD app; ArgoCD Image Updater redeploys when a
  new image digest is pushed

`scripts/make-og-image.mjs` regenerates `public/og-default.png`.
