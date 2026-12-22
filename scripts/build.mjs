import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { batchKey } from './lib/companies.mjs';
import { readJson } from './lib/io.mjs';
import * as pages from './lib/pages.mjs';
import { findSimilar } from './lib/similar.mjs';
import { computeStats } from './lib/stats.mjs';

const started = Date.now();
const lap = (label) => console.log(`${label}: ${((Date.now() - started) / 1000).toFixed(1)}s`);
const [companies, launches, news, updates, meta, sites, teardowns] = await Promise.all([
  readJson('data/companies.json'),
  readJson('data/launches.json'),
  readJson('data/news.json'),
  readJson('data/updates.json'),
  readJson('data/meta.json'),
  readJson('data/sites.json', {}),
  readJson('content/teardowns.json'),
]);

const bySlug = new Map(companies.map((c) => [c.slug, c]));
for (const t of teardowns) if (!bySlug.has(t.slug)) throw new Error(`Teardown for unknown company: ${t.slug}`);
const site = { companies, bySlug, launches, news, updates, meta, sites, teardowns, stats: computeStats(companies, sites), url: pages.SITE_URL };
const similar = findSimilar(companies);
lap('similar companies');
const history = new Map();
for (const u of updates) {
  for (const kind of ['status', 'pitch', 'renamed', 'headlines']) {
    for (const change of u[kind] ?? []) history.set(change.slug, [...(history.get(change.slug) ?? []), { ...change, kind, date: u.date }]);
  }
}

await rm('dist', { recursive: true, force: true });
lap('old build removed');
await mkdir('dist/c', { recursive: true });
await mkdir('dist/teardowns', { recursive: true });
await cp('site', 'dist', { recursive: true });

const out = new Map([
  ['index.html', pages.home(site)],
  ['explore.html', pages.explore(site)],
  ['patterns.html', pages.patterns(site)],
  ['teardowns.html', pages.teardownIndex(site)],
  ['week.html', pages.week(site)],
  ['lab.html', pages.lab(site)],
  ['about.html', pages.about(site)],
  ['404.html', pages.notFound()],
  ['feed.xml', pages.feed(site)],
  ['sitemap.xml', pages.sitemap(site)],
  ['robots.txt', `User-agent: *\nAllow: /\nSitemap: ${pages.SITE_URL}/sitemap.xml\n`],
]);
for (const t of teardowns) out.set(`teardowns/${t.slug}.html`, pages.teardown(site, t));
for (const c of companies) {
  out.set(`c/${c.slug}.html`, pages.company(site, c, similar.get(c.slug), history.get(c.slug) ?? []));
}

const ordered = [...companies].sort((a, b) => batchKey(b.batch) - batchKey(a.batch) || a.name.localeCompare(b.name));
out.set('index.json', JSON.stringify(ordered.map((c) => {
  const s = sites[c.slug];
  return [c.slug, c.name, c.one, c.batch, c.status, c.industry, c.tags, launches[c.slug] ? 1 : 0, s?.colors[0] ?? '', c.team ?? 0, c.top ? 1 : 0, s?.fonts ?? [], s?.tech ?? [], s?.cta ?? ''];
})));
out.set('keywords.json', JSON.stringify(Object.fromEntries(companies.map((c) => [c.slug, c.kw]))));

lap('pages rendered');

const files = [...out];
for (let i = 0; i < files.length; i += 200) {
  await Promise.all(files.slice(i, i + 200).map(([name, body]) => writeFile(`dist/${name}`, body)));
}
lap(`${files.length} files written`);
