import test from 'node:test';
import assert from 'node:assert/strict';
import { assertHealthy, batchKey, batchShort, diffCompanies, mergeWeek, sameWords, normalise, safeUrl } from '../scripts/lib/companies.mjs';
import { background, callToAction, extractSite, fonts, pageProblem, palette, robotsAllowsRoot, toHex } from '../scripts/lib/extract.mjs';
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
