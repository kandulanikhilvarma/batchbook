import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { batchKey } from './lib/companies.mjs';
import * as ideaPages from './lib/idea-pages.mjs';
import { crossings, lineage, origin, secondChances } from './lib/ideas.mjs';
import { readJson } from './lib/io.mjs';
import { computeMarkets } from './lib/markets.mjs';
import * as pages from './lib/pages.mjs';
import { findSimilar } from './lib/similar.mjs';
import { computeStats } from './lib/stats.mjs';

const started = Date.now();
const lap = (label) => console.log(`${label}: ${((Date.now() - started) / 1000).toFixed(1)}s`);
const [companies, launches, news, updates, meta, sites, teardowns, ideas] = await Promise.all([
  readJson('data/companies.json'),
  readJson('data/launches.json'),
  readJson('data/news.json'),
  readJson('data/updates.json'),
  readJson('data/meta.json'),
  readJson('data/sites.json', {}),
  readJson('content/teardowns.json'),
  readJson('content/ideas.json'),
]);

const bySlug = new Map(companies.map((c) => [c.slug, c]));
for (const t of teardowns) if (!bySlug.has(t.slug)) throw new Error(`Teardown for unknown company: ${t.slug}`);
for (const i of ideas) for (const slug of [i.from, ...i.seen]) if (!bySlug.has(slug)) throw new Error(`Idea ${i.id} names an unknown company: ${slug}`);
const site = { companies, bySlug, launches, news, updates, meta, sites, teardowns, stats: computeStats(companies, sites), url: pages.SITE_URL };
const similar = findSimilar(companies, 30);
lap('similar companies');
Object.assign(site, { ideas, grid: crossings(companies), market: computeMarkets(companies, sites), chances: secondChances(companies, similar) });
// Shuffled by a fixed rule so neighbouring days differ but every build agrees.
const spread = (list) => list.map((x, i) => [(i * 7919) % 104729, x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
site.play = {
  ideas: spread(ideas.map((i) => ({ id: i.id, title: i.title, problem: i.problem, text: ideaPages.ideaText(i), first: i.first, test: i.test }))),
  chances: spread(site.chances.map(({ company: c, later }) => ({ slug: c.slug, name: c.name, one: c.one, later: later.slice(0, 2).map((x) => x.name) }))),
  quotes: spread(companies.filter((c) => origin(launches[c.slug]?.why)).map((c) => ({ slug: c.slug, name: c.name, why: launches[c.slug].why }))),
};
lap('ideas and markets');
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
await mkdir('dist/markets', { recursive: true });
await cp('site', 'dist', { recursive: true });

const out = new Map([
  ['index.html', pages.home(site)],
  ['explore.html', pages.explore(site)],
  ['patterns.html', pages.patterns(site, ideaPages.howTheyStart(site))],
  ['teardowns.html', pages.teardownIndex(site)],
  ['week.html', pages.week(site)],
  ['lab.html', pages.lab(ideaPages.ideaNav('lab'))],
  ['ideas.html', ideaPages.ideas(site)],
  ['second-chances.html', ideaPages.secondChances(site)],
  ['gaps.html', ideaPages.gaps(site)],
  ['origins.html', ideaPages.origins(site)],
  ['markets.html', ideaPages.marketIndex(site)],
  ['notebook.html', ideaPages.notebook()],
  ['play.json', JSON.stringify(site.play)],
  ['gaps.json', JSON.stringify({ approaches: site.grid.approaches.map((a) => a.name), fields: site.grid.fields.map((f) => f.name), cells: site.grid.cells.map((r) => r.map((x) => [x.slugs, Number(x.expected.toFixed(1))])) })],
  ['changes.json', JSON.stringify(Object.fromEntries([...history].map(([slug, list]) => [slug, list.slice(0, 3).map((h) => [h.date, h.kind, h.from, h.to])])))],
  ['about.html', pages.about(site)],
  ['404.html', pages.notFound()],
  ['feed.xml', pages.feed(site)],
  ['sitemap.xml', pages.sitemap(site)],
  ['robots.txt', `User-agent: *\nAllow: /\nSitemap: ${pages.SITE_URL}/sitemap.xml\n`],
]);
for (const m of site.market.markets) out.set(`markets/${m.slug}.html`, ideaPages.marketPage(site, m));
for (const t of teardowns) out.set(`teardowns/${t.slug}.html`, pages.teardown(site, t));
for (const c of companies) {
  out.set(`c/${c.slug}.html`, pages.company(site, c, lineage(c, similar.get(c.slug)), history.get(c.slug) ?? []));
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
