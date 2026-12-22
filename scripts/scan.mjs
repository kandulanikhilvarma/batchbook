// Usage: node scripts/scan.mjs [--shard=1/3] [--only=slug,slug] [--skip=done.json,done.json] [--out=data/sites.json]
import { extractSite, pageProblem, robotsAllowsRoot } from './lib/extract.mjs';
import { pool, readJson, USER_AGENT, writeJson } from './lib/io.mjs';
import { host } from './lib/launches.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const [shard, shards] = (args.shard ?? '1/1').split('/').map(Number);
const only = args.only?.split(',');
const out = args.out ?? 'data/sites.json';
const root = (h) => h.split('.').slice(-2).join('.');

async function get(url, { timeout = 10_000, limit = 1_500_000 } = {}) {
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, accept: 'text/html,text/css,*/*;q=0.5', 'accept-language': 'en' },
    signal: AbortSignal.timeout(timeout),
  });
  const chunks = [];
  let size = 0;
  if (response.body) {
    for await (const chunk of response.body) {
      chunks.push(chunk);
      size += chunk.length;
      if (size > limit) break;
    }
  }
  return { response, text: Buffer.concat(chunks).toString('utf8') };
}

// AbortSignal.timeout does not keep the process alive, so a stalled body could end the scan early.
function deadline(promise, ms) {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('deadline'), { name: 'TimeoutError' })), ms);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

let cpu = 0;

async function scan(company) {
  const origin = new URL(company.web).origin;
  try {
    const robots = await get(`${origin}/robots.txt`, { timeout: 6_000, limit: 200_000 });
    if (robots.response.ok && !/<html/i.test(robots.text) && !robotsAllowsRoot(robots.text)) return { skip: 'robots' };
  } catch (error) {
    if (['ENOTFOUND', 'ECONNREFUSED'].includes(error.cause?.code)) return { skip: 'offline' };
  }
  const { response, text: html } = await get(company.web);
  if (!response.ok) return { skip: `http-${response.status}` };
  if (!/html/i.test(response.headers.get('content-type') ?? 'html')) return { skip: 'not-html' };
  // A site that lands on another company's domain says nothing about this one.
  if (company.status === 'Acquired' && root(host(response.url)) !== root(host(company.web))) return { skip: 'redirected' };
  const problem = pageProblem(html);
  if (problem) return { skip: problem };
  const sheets = [...html.matchAll(/<link\b[^>]*rel=["']?stylesheet[^>]*>/gi)]
    .map(([tag]) => tag.match(/\shref=["']?([^"'\s>]+)/i)?.[1]?.replace(/&amp;/g, '&'))
    .filter((href) => href && !/fonts\.googleapis|font-?awesome|cookie/i.test(href))
    .slice(0, 2);
  const css = await Promise.all(sheets.map(async (href) => {
    try {
      const sheet = await get(new URL(href, response.url).href, { timeout: 6_000, limit: 600_000 });
      return sheet.response.ok ? sheet.text : '';
    } catch {
      return '';
    }
  }));
  const started = performance.now();
  const site = extractSite({ html, css: css.join('\n'), headers: response.headers, url: response.url });
  cpu += performance.now() - started;
  return { site };
}

const companies = (await readJson('data/companies.json')).filter((c) => c.web && c.status !== 'Inactive');
const done = new Set((await Promise.all((args.skip?.split(',') ?? []).map((f) => readJson(f)))).flatMap(Object.keys));
const pending = companies.filter((c) => (only ? only.includes(c.slug) : !done.has(c.slug)));
const targets = pending.filter((_, i) => only || i % shards === shard - 1);
const previous = only ? await readJson('data/sites.json', {}) : {};
const result = {};
const outcomes = {};

await pool(targets, 24, async (company) => {
  let outcome;
  try {
    outcome = await deadline(scan(company), 30_000);
  } catch (error) {
    outcome = { skip: error.name === 'TimeoutError' ? 'timeout' : 'unreachable' };
  }
  const label = outcome.site ? 'ok' : outcome.skip;
  outcomes[label] = (outcomes[label] ?? 0) + 1;
  if (outcome.site) result[company.slug] = outcome.site;
  // Removal reasons are recorded so the merge can drop last week's record; other failures keep it.
  else if (['robots', 'parked', 'redirected'].includes(outcome.skip)) result[company.slug] = null;
});

const merged = only ? Object.fromEntries(Object.entries({ ...previous, ...result }).filter(([, site]) => site)) : result;
await writeJson(out, Object.fromEntries(Object.entries(merged).sort(([a], [b]) => a.localeCompare(b))));
console.log(`shard ${shard}/${shards}: ${targets.length} sites in ${Math.round(performance.now() / 1000)}s, ${Math.round(cpu / 1000)}s parsing`, outcomes);
process.exit(0);
