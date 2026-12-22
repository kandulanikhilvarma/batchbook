import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { assertHealthy, batchKey, batchShort, diffCompanies, mergeWeek, sameWords, normalise, safeUrl } from '../scripts/lib/companies.mjs';
import { background, callToAction, extractSite, features, fonts, once, pageProblem, palette, robotsAllowsRoot, toHex } from '../scripts/lib/extract.mjs';
import { crossings, launchPitch, lineage, openFields, origin, ORIGIN_GROUPS, secondChances } from '../scripts/lib/ideas.mjs';
import { computeMarkets } from '../scripts/lib/markets.mjs';
import { APPROACHES, FIELDS, motion, plausible } from '../site/lexicon.js';
import { excerpt, matchLaunches, sentences } from '../scripts/lib/launches.mjs';
import { clip, escapeHtml, plain } from '../scripts/lib/text.mjs';

const raw = (over) => ({ slug: 'acme', name: 'Acme', former_names: [], website: 'acme.com', one_liner: 'Rockets', long_description: 'Rocket sleds for coyotes', status: 'Active', batch: 'Winter 2021', tags: [], ...over });

test('safeUrl accepts web links and rejects script links', () => {
  assert.equal(safeUrl('acme.com'), 'https://acme.com/');
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(safeUrl(''), null);
});

test('batches sort by time and shorten', () => {
  assert.ok(batchKey('Winter 2021') < batchKey('Summer 2021'));
  assert.ok(batchKey('Fall 2020') < batchKey('Winter 2021'));
  assert.equal(batchShort('Summer 2009'), 'S09');
});

test('diff reports new, changed and renamed companies', () => {
  const before = normalise([raw(), raw({ slug: 'b', name: 'B' })]);
  const after = normalise([raw({ status: 'Acquired', one_liner: 'Trains' }), raw({ slug: 'b', name: 'Bee' }), raw({ slug: 'c', name: 'C' })]);
  const d = diffCompanies(before, after);
  assert.deepEqual(d.added, ['c']);
  assert.deepEqual(d.status, [{ slug: 'acme', from: 'Active', to: 'Acquired' }]);
  assert.deepEqual(d.pitch, [{ slug: 'acme', from: 'Rockets', to: 'Trains' }]);
  assert.deepEqual(d.renamed, [{ slug: 'b', from: 'B', to: 'Bee' }]);
});

test('health check blocks a shrunken or malformed company list', () => {
  const many = normalise(Array.from({ length: 6000 }, (_, i) => raw({ slug: `c${i}` })));
  assert.doesNotThrow(() => assertHealthy(many, many));
  assert.throws(() => assertHealthy(many.slice(0, 5500), many), /shrank/);
  assert.throws(() => assertHealthy(many.slice(0, 10), []), /too small/);
  assert.throws(() => assertHealthy([...many.slice(1), { ...many[0], slug: '../x' }], many), /valid slug/);
  assert.throws(() => assertHealthy([...many, many[0]], many), /Duplicate/);
});

test('text helpers decode, strip and escape', () => {
  assert.equal(plain('<p>A &amp; B<script>x</script></p>'), 'A & B');
  assert.equal(escapeHtml('<img onerror="x">'), '&lt;img onerror=&quot;x&quot;&gt;');
  assert.ok(clip('word '.repeat(100), 50).length <= 50);
});

test('colours normalise and builder defaults are ignored', () => {
  assert.equal(toHex('#F60'), '#ff6600');
  assert.equal(toHex('rgb(255, 102, 0)'), '#ff6600');
  assert.equal(toHex('hsl(24, 100%, 50%)'), '#ff6600');
  assert.deepEqual(palette('a{color:#f60}b{color:#f60}c{color:#cf2e2e}d{color:#fff}e{color:#1144cc}'), ['#ff6600', '#1144cc']);
  assert.equal(background('', ':root{--bg:#101010}body{background:var(--bg)}'), '#101010');
});

test('fonts are read from use, cleaned and filtered', () => {
  assert.deepEqual(fonts('', '@font-face{font-family:Unused}body{font-family:"__Inter_abc123",sans-serif}h1{font-family:"Fa Brands 400"}'), ['Inter']);
  assert.deepEqual(fonts('<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400">', ''), ['DM Sans']);
});

test('call to action prefers specific labels', () => {
  assert.equal(callToAction('<a>Learn more</a><a>Learn more</a><a href="/s">Start building →</a><button>Accept cookie policy</button>'), 'Start building');
});

test('site extraction survives hostile markup', () => {
  const html = '<title>T</title><meta name="description" content="&lt;script&gt;alert(1)&lt;/script&gt;hi"><meta property="og:image" content="javascript:alert(1)"><h1>Hello <b>there</b></h1><a href="/pricing">Pricing</a><a href="https://www.linkedin.com/company/acme/">in</a>';
  const s = extractSite({ html, css: '', headers: new Headers({ 'x-vercel-id': '1' }), url: 'https://acme.com/' });
  assert.equal(s.h1, 'Hello there');
  assert.equal(s.image, null);
  assert.equal(s.desc, 'hi');
  assert.equal(s.hosting, 'Vercel');
  assert.deepEqual(s.pages, ['Pricing']);
  assert.equal(s.links.linkedin, 'https://www.linkedin.com/company/acme');
});

test('parked and blocked pages are not treated as designs', () => {
  assert.equal(pageProblem(`Buy this domain ${' '.repeat(500)}`), 'parked');
  assert.equal(pageProblem(`<title>Just a moment...</title>${' '.repeat(500)}`), 'blocked');
});

test('robots.txt opt-outs are respected', () => {
  assert.equal(robotsAllowsRoot('User-agent: *\nDisallow: /admin'), true);
  assert.equal(robotsAllowsRoot('User-agent: *\nDisallow: /'), false);
  assert.equal(robotsAllowsRoot('User-agent: *\nDisallow: /\nAllow: /$'), true);
  assert.equal(robotsAllowsRoot('User-agent: BatchbookBot\nDisallow: /\n\nUser-agent: *\nAllow: /'), false);
  assert.equal(robotsAllowsRoot('User-agent: GPTBot\nDisallow: /'), true);
});

test('launch posts match on name and year, not name alone', () => {
  const companies = normalise([raw({ slug: 'acme-old', batch: 'Summer 2012', website: 'old.com' }), raw({ slug: 'acme-new', batch: 'Winter 2021', website: 'new.com' })]);
  const post = { objectID: '1', title: 'Launch HN: Acme (YC W21) – Rockets', created_at: '2021-02-01T00:00:00Z', points: 5, story_text: 'We started Acme because shipping rockets by hand was painful for everyone.<p>We built the backend in Rust and store everything in Postgres.' };
  const found = matchLaunches([post], companies);
  assert.deepEqual(Object.keys(found), ['acme-new']);
  assert.match(found['acme-new'].why, /painful/);
  assert.match(found['acme-new'].how, /Rust/);
});

test('one sentence is never used for two answers', () => {
  const list = sentences('We started this because the pricing problem was painful, so we charge $5 per month for it.');
  const used = new Set();
  assert.ok(excerpt(list, 'why', used));
  assert.equal(excerpt(list, 'money', used), null);
});

test('a second run in the same week merges instead of adding a new week', () => {
  const change = (from, to) => [{ slug: 'a', from, to }];
  const merged = mergeWeek(
    { date: '2026-12-21', total: 1, added: ['x'], launches: [], status: change('Active', 'Inactive'), pitch: change('A', 'B'), renamed: [] },
    { date: '2026-12-22', total: 2, added: ['x', 'y'], launches: [], status: change('Inactive', 'Active'), pitch: change('B', 'C'), renamed: [] },
  );
  assert.deepEqual(merged.added, ['x', 'y']);
  assert.deepEqual(merged.status, []);
  assert.deepEqual(merged.pitch, change('A', 'C'));
  assert.equal(merged.date, '2026-12-22');
});

test('punctuation alone does not count as a new headline', () => {
  assert.ok(sameWords('Meet Bit .', 'Meet Bit'));
  assert.ok(!sameWords('Tech hiring is changing', 'Hire for the agentic era'));
});

test('text repeated by an animation is read once', () => {
  assert.equal(once('Book a demo Book a demo'), 'Book a demo');
  assert.equal(once('EHR Integrated EHR Integrated EHR Integrated'), 'EHR Integrated');
  assert.equal(once('gloglo'), 'gloglo');
  assert.equal(callToAction('<a><span>Book a demo</span><span>Book a demo</span></a>'), 'Book a demo');
});

test('homepage headings keep product points and drop page furniture', () => {
  const html = '<h2>Match invoices to orders</h2><h2>Trusted by thousands</h2><h3>Approve spend from Slack</h3><h2>Ready to start?</h2><footer><h3>Legal and other links</h3></footer><h2>Match invoices to orders</h2>';
  assert.deepEqual(features(html), ['Match invoices to orders', 'Approve spend from Slack']);
});

test('the main button shows how people start', () => {
  assert.equal(motion('Book a demo'), 'Talk to sales first');
  assert.equal(motion('Join the waitlist'), 'Join a waitlist');
  assert.equal(motion('Start free trial'), 'Start on your own');
  assert.equal(motion(null), null);
});

const company = (slug, batch, status = 'Active', over = {}) => ({ slug, name: slug, batch, status, one: `${slug} makes things`, long: '', tags: ['Drones'], industry: 'Industrials', sub: 'Drones', team: 5, top: 0, kw: [], ...over });
// Batches under 20 companies are still filling up, so they do not count as the newest.
const batchOf = (prefix, batch, over) => Array.from({ length: 20 }, (_, i) => company(`${prefix}${i}`, batch, 'Active', over));

test('gaps count companies by approach and field, and skip fields asked to skip', () => {
  const list = [company('a', 'Winter 2026', 'Active', { one: 'AI agents for insurance', tags: [] }), company('b', 'Winter 2026', 'Active', { one: 'Marketplace for farmers', tags: [] })];
  const grid = crossings(list);
  assert.equal(grid.approaches.length, APPROACHES.length);
  assert.equal(grid.cells.length, FIELDS.length);
  const x = APPROACHES.findIndex((a) => a.name === 'AI agents');
  const y = FIELDS.findIndex((f) => f.name === 'Insurance');
  assert.deepEqual(grid.cells[y][x].slugs, ['a']);
  assert.ok(openFields(grid, 'AI agents', ['Insurance'], 50).every((f) => (f.name ?? f.field) !== 'Insurance'));
});

test('lineage splits close matches by when they were funded', () => {
  const similar = [company('old', 'Winter 2015'), company('peer', 'Winter 2020'), company('new', 'Winter 2025')].map((c) => ({ company: c, score: 10 }));
  const { before, during, after } = lineage(company('me', 'Summer 2020'), [...similar, { company: company('far', 'Winter 2010'), score: 1 }]);
  assert.deepEqual([before, during, after].map((l) => l.map((c) => c.slug)), [['old'], ['peer'], ['new']]);
});

test('second chances need a closed company and two recent ones in the same market', () => {
  const closed = company('closed', 'Winter 2015', 'Inactive');
  const later = [company('one', 'Winter 2026'), company('two', 'Spring 2026')];
  const other = company('other', 'Summer 2026', 'Active', { tags: ['Law'], sub: 'Legal' });
  const rest = batchOf('rest', 'Summer 2026', { tags: [], sub: 'B2B' });
  const map = (list) => new Map([['closed', list.map((c) => ({ company: c, score: 5 }))]]);
  assert.deepEqual(secondChances([closed, ...later, ...rest], map(later)).map((x) => x.company.slug), ['closed']);
  assert.equal(secondChances([closed, later[0], other, ...rest], map([later[0], other])).length, 0);
});

test('markets show direction and judge outcomes on older companies only', () => {
  const list = [
    ...Array.from({ length: 3 }, (_, i) => company(`old${i}`, 'Winter 2015', i ? 'Active' : 'Inactive')),
    ...batchOf('law', 'Winter 2024', { tags: ['Law'] }),
    ...batchOf('new', 'Winter 2026'),
  ];
  const { markets, bySlug } = computeMarkets(list, { new0: { cta: 'Book a demo' } });
  assert.deepEqual(markets.map((m) => m.name), ['Drones', 'Law']);
  const drones = bySlug.get('drones');
  assert.deepEqual([drones.recent, drones.prior, drones.direction], [20, 0, 'Rising']);
  assert.equal(drones.mature.n ?? drones.mature.total, 3);
  assert.deepEqual(bySlug.get('drones').motions, [{ name: 'Talk to sales first', n: 1 }]);
});

test('founder reasons are grouped only when the wording is clear', () => {
  assert.equal(origin('We pivoted from a chat app'), 'Changed direction');
  assert.equal(origin('While working at a bank, we saw this daily'), 'Found it at work');
  assert.equal(origin('Payments are slow'), null);
  assert.ok(ORIGIN_GROUPS.some((g) => g.name === 'Came out of research'));
  assert.equal(launchPitch('Launch HN: Acme (YC W21) – Rockets for coyotes'), 'Rockets for coyotes');
});

test('idea briefs are complete and point at real companies', async () => {
  const read = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), 'utf8'));
  const [ideas, companies] = await Promise.all([read('content/ideas.json'), read('data/companies.json')]);
  const slugs = new Set((Array.isArray(companies) ? companies : Object.values(companies)).map((c) => c.slug));
  assert.equal(new Set(ideas.map((i) => i.id)).size, ideas.length);
  for (const i of ideas) {
    for (const key of ['id', 'route', 'title', 'who', 'problem', 'first', 'why', 'risk', 'test']) assert.ok(i[key], `${i.id} has no ${key}`);
    for (const slug of [i.from, ...i.seen].flat().filter(Boolean)) assert.ok(slugs.has(slug), `${i.id} names ${slug}`);
  }
  assert.ok(APPROACHES.every((a) => FIELDS.some((f) => plausible(a.name, f.name))));
});
