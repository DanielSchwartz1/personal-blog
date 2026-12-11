#!/usr/bin/env node
// One-off migration: WordPress WXR export -> Markdown post folders.
//
//   node scripts/import-wordpress.mjs <export.xml> <output-dir>
//
// Every published WordPress post becomes <output-dir>/<date>-<slug>/index.md
// plus its images, downloaded next to it. The slug is kept exactly, so the
// post keeps its old URL (https://blog.schwartzdaniel.com/<slug>/) and its
// Google ranking. The Yoast meta description becomes `description`, the
// Yoast focus keyword is added to `tags`.
//
// The output is meant for the private content repo, never for this one.

import { XMLParser } from 'fast-xml-parser';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';
import fs from 'node:fs/promises';
import path from 'node:path';

const [xmlPath, outDir] = process.argv.slice(2);
if (!xmlPath || !outDir) {
  console.error('usage: node scripts/import-wordpress.mjs <export.xml> <output-dir>');
  process.exit(1);
}

const OLD_ORIGIN = 'https://blog.schwartzdaniel.com';

const parser = new XMLParser({
  ignoreAttributes: false,
  cdataPropName: false,
  isArray: (name) => ['item', 'category', 'wp:postmeta'].includes(name),
});
const channel = parser.parse(await fs.readFile(xmlPath, 'utf8')).rss.channel;
const items = channel.item;

const str = (v) => (v == null ? '' : typeof v === 'object' ? String(v['#text'] ?? '') : String(v));
const meta = (item, key) =>
  str((item['wp:postmeta'] || []).find((m) => str(m['wp:meta_key']) === key)?.['wp:meta_value']);

const attachments = new Map(
  items
    .filter((i) => str(i['wp:post_type']) === 'attachment')
    .map((i) => [str(i['wp:post_id']), str(i['wp:attachment_url'])]),
);

// --- WordPress classic-editor content has no <p> tags: paragraphs are blank
// lines and single newlines are <br>. This is a small version of WP's wpautop.
const BLOCK = 'ul|ol|blockquote|table|thead|tbody|tr|div|figure|hr';
function autop(html) {
  if (/<!-- wp:/.test(html)) return html.replace(/<!-- \/?wp:[^>]*-->/g, ''); // block editor: already HTML
  // Whole elements that must not be split or wrapped: code, headings,
  // list items, existing paragraphs.
  const pres = [];
  html = html.replace(/<(pre|h[1-6]|li|p)\b[^>]*>[\s\S]*?<\/\1>/g, (m) => `\n\n\u0000${pres.push(m) - 1}\u0000\n\n`);
  html = html.replace(new RegExp(`(<\\/?(?:${BLOCK})\\b[^>]*>)`, 'g'), '\n\n$1\n\n');
  html = html
    .split(/\n\s*\n/)
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => {
      if (/^<\/?(?:li|ul|ol|h[1-6]|pre|blockquote|table|thead|tbody|tr|td|th|div|p|figure|hr)\b/.test(c) || /^\u0000\d+\u0000$/.test(c)) return c;
      return `<p>${c.replace(/\n/g, '<br>\n')}</p>`;
    })
    .join('\n');
  return html.replace(/\u0000(\d+)\u0000/g, (_, i) => pres[Number(i)]);
}

const td = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
  emDelimiter: '_',
});
td.use(gfm);
// "1.  item" -> "1. item", "-   item" -> "- item"
td.addRule('listItem', {
  filter: 'li',
  replacement(content, node) {
    content = content.replace(/^\n+/, '').replace(/\n+$/, '\n').replace(/\n/gm, '\n   ');
    const parent = node.parentNode;
    const siblings = Array.prototype.filter.call(parent.childNodes, (n) => n.nodeName === 'LI');
    const marker = parent.nodeName === 'OL' ? `${siblings.indexOf(node) + 1}.` : '-';
    return `${marker} ${content}${node.nextSibling && !/\n$/.test(content) ? '\n' : ''}`;
  },
});

// WordPress <pre> blocks have no inner <code>: make them fenced code blocks.
td.addRule('pre', {
  filter: 'pre',
  replacement(_content, node) {
    const text = node.textContent.replace(/\n+$/, '');
    return `\n\n\`\`\`\n${text}\n\`\`\`\n\n`;
  },
});
// Multi-line <code>…<br>…</code> snippets: also a fenced code block.
td.addRule('multilineCode', {
  filter: (node) => node.nodeName === 'CODE' && node.parentNode.nodeName !== 'PRE' && /<br/i.test(node.innerHTML),
  replacement(_content, node) {
    const text = node.innerHTML
      .replace(/<br\s*\/?>\n?/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&amp;/g, '&')
      .replace(/^\s*\n/, '')
      .replace(/\s+$/, '');
    return `\n\n\`\`\`\n${text}\n\`\`\`\n\n`;
  },
});

// TablePress shortcodes ([table id=1 /]): the table data is not in the export,
// so take the rendered table from the live post page.
async function inlineTablePress(html, link) {
  const ids = [...html.matchAll(/\[table id=(\d+) \/\]/g)].map((m) => m[1]);
  if (!ids.length) return html;
  const page = await (await fetch(link)).text();
  for (const id of ids) {
    const table = page.match(new RegExp(`<table id="tablepress-${id}"[\\s\\S]*?</table>`));
    if (!table) console.warn(`  ! table ${id} not found on ${link}`);
    else html = html.replace(`[table id=${id} /]`, table[0].replace(/ class="[^"]*"/g, '').replace(/\t/g, ''));
  }
  return html;
}

async function download(url, dest) {
  try {
    await fs.access(dest);
    return true; // already downloaded on an earlier run
  } catch {}
  const res = await fetch(url);
  if (!res.ok) {
    console.warn(`  ! ${res.status} ${url}`);
    return false;
  }
  await fs.writeFile(dest, Buffer.from(await res.arrayBuffer()));
  return true;
}

// WordPress puts resized copies in content (foo-1024x379.png); use the original.
const original = (url) => url.replace(/-\d+x\d+(\.[a-z]+)$/i, '$1');

const yaml = (s) => JSON.stringify(s); // JSON strings are valid YAML scalars
const yamlList = (a) => `[${a.map(yaml).join(', ')}]`;

const posts = items.filter((i) => str(i['wp:post_type']) === 'post' && str(i['wp:status']) === 'publish');
await fs.mkdir(outDir, { recursive: true });

for (const item of posts) {
  const title = str(item.title).trim();
  const slug = str(item['wp:post_name']);
  const date = str(item['wp:post_date']).slice(0, 10);
  // Full UTC timestamp keeps the order of posts published on the same day.
  const published = str(item['wp:post_date_gmt']).replace(' ', 'T') + 'Z';
  const updated = str(item['wp:post_modified']).slice(0, 10);
  const dir = path.join(outDir, `${date}-${slug}`);
  await fs.mkdir(dir, { recursive: true });
  console.log(`${date} ${slug}`);

  const cats = (item.category || []).map((c) => ({ domain: c['@_domain'], name: str(c).trim() }));
  const categories = [...new Set(cats.filter((c) => c.domain === 'category').map((c) => c.name))];
  const focus = meta(item, '_yoast_wpseo_focuskw').trim();
  const tags = [
    ...new Set(
      cats
        .filter((c) => c.domain === 'post_tag')
        .flatMap((c) => c.name.split(';'))
        .concat(focus ? [focus] : [])
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t && t !== 'ansbile'),
    ),
  ];

  let html = await inlineTablePress(str(item['content:encoded']), str(item.link));
  html = html
    .replace(/<h[1-6]>\s*<\/h[1-6]>/g, '') // empty headings
    .replace(/Stay up-to-date and <a class="shownewsletterbox"[^>]*>[^<]*<\/a>/g, '') // dead newsletter popup
    .replaceAll(`${OLD_ORIGIN}/wp-content/`, '/wp-content/');

  // Download every image and point the post at its local copy.
  const images = new Map(); // original URL -> local file name
  for (const [, src] of html.matchAll(/<img[^>]+src="([^"]+)"/g)) {
    const abs = new URL(src, OLD_ORIGIN).href;
    const orig = original(abs);
    const name = path.basename(new URL(orig).pathname);
    if (await download(orig, path.join(dir, name))) images.set(src, name);
  }
  html = html.replace(/<img([^>]+)src="([^"]+)"([^>]*)>/g, (m, a, src, b) =>
    images.has(src) ? `<img${a}src="./${images.get(src)}"${b}>` : m,
  );
  // An image wrapped in a link to its own full-size file: keep only the image.
  html = html.replace(/<a href="[^"]*\/wp-content\/uploads\/[^"]*">\s*(<img[^>]*>)\s*<\/a>/g, '$1');
  // Links to other posts on the old blog -> same path on the new one.
  html = html.replace(new RegExp(`href="${OLD_ORIGIN.replace(/\./g, '\\.')}(/[^"]*)"`, 'g'), 'href="$1"');

  let body = td.turndown(autop(html)).replace(/\n{3,}/g, '\n\n').trim();

  // Featured image -> cover
  let cover = '';
  const thumb = attachments.get(meta(item, '_thumbnail_id'));
  if (thumb) {
    const name = path.basename(new URL(original(thumb)).pathname);
    if (await download(original(thumb), path.join(dir, name))) cover = name;
  }

  let description = meta(item, '_yoast_wpseo_metadesc').trim();
  if (!description) {
    const text = body.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/[#*_`>\[\]()-]/g, '').replace(/\s+/g, ' ').trim();
    description = text.slice(0, 155).replace(/\s+\S*$/, '') + '…';
  }

  const fm = [
    '---',
    `title: ${yaml(title)}`,
    `description: ${yaml(description)}`,
    `date: ${published}`,
    updated && updated > date ? `updated: ${updated}` : null,
    `slug: ${yaml(slug)}`,
    `categories: ${yamlList(categories.length ? categories : ['Others'])}`,
    `tags: ${yamlList(tags)}`,
    cover ? `cover: ${yaml('./' + cover)}` : null,
    cover ? `coverAlt: ${yaml(title)}` : null,
    '---',
    '',
  ]
    .filter((l) => l !== null)
    .join('\n');

  await fs.writeFile(path.join(dir, 'index.md'), `${fm}\n${body}\n`);
}

console.log(`\n${posts.length} posts written to ${outDir}`);
