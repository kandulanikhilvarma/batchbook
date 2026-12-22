import { fetchJson } from './io.mjs';
import { clip, decodeEntities, plain } from './text.mjs';

const SIGNALS = {
  why: [
    [/\b(we|i) (started|founded|began|decided to build|built this|got the idea|came up with)\b/i, 3],
    [/\b(frustrat|struggl|painful|fed up|annoy|tedious)/i, 2],
    [/\b(the|a|this) (core |main |big(gest)? )?problem\b/i, 2],
    [/\b(realized|noticed|discovered|experienced|firsthand|first-hand)\b/i, 2],
    [/\b(previous(ly)?|used to|at my (last|old)|while (working|building)|when (we|i) (were|was))\b/i, 1],
    [/\bbecause\b/i, 1],
  ],
  how: [
    [/\b(under the hood|architecture|tech stack|our stack|technical(ly)?)\b/i, 3],
    [/\b(we|i)( have|'ve)? (built|wrote|use|run|implemented|trained|designed|fine-?tuned)\b/i, 2],
    [/\b(written in|built (on|with|using|in)|powered by|works by|runs on|compiles?|on top of)\b/i, 3],
    [/\b(Postgres|PostgreSQL|Rust|Python|TypeScript|React|Kubernetes|AWS|WebAssembly|WASM|LLMs?|GPUs?|Docker|Redis|ClickHouse|Elixir|Golang|open[- ]source)\b/, 2],
  ],
  money: [
    [/\b(we (charge|make money|plan to (charge|make money))|business model|pricing|our price)\b/i, 3],
    [/\$\s?\d/, 2],
    [/\b(per (month|seat|user|year)|free (tier|plan)|subscription|usage-based|monetiz|revenue share)\b/i, 2],
  ],
};

export function sentences(html) {
  return decodeEntities((html || '').replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, (a) => plain(a)).replace(/<p>|<\/p>|<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ''))
    .split(/\n+|(?<=[.!?])\s+(?=[A-Z"“(])/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length > 45 && !/^(hi|hey|hello)\b.{0,60}$/i.test(s) && (s.match(/https?:/g) ?? []).length < 2);
}

export function excerpt(list, kind, used = new Set()) {
  let best = null;
  for (const [index, sentence] of list.entries()) {
    if (used.has(sentence)) continue;
    let score = SIGNALS[kind].reduce((sum, [pattern, weight]) => sum + (pattern.test(sentence) ? weight : 0), 0);
    if (sentence.length > 260) score -= 1;
    if (/\?$/.test(sentence)) score -= 2;
    if (score < 2) continue;
    // Founders usually explain themselves early in the post.
    if (kind === 'why') score -= index * 0.06;
    if (!best || score > best.score) best = { score, sentence };
  }
  if (!best) return null;
  used.add(best.sentence);
  return clip(best.sentence, 240);
}

const key = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const host = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

const SHARED_HOSTS = new Set(['github.com', 'youtube.com', 'news.ycombinator.com', 'producthunt.com', 'medium.com', 'apps.apple.com', 'play.google.com', 'techcrunch.com', 'twitter.com', 'x.com', 'notion.site', 'loom.com']);

export function matchLaunches(hits, companies) {
  const byName = new Map();
  const byHost = new Map();
  for (const c of companies) {
    for (const name of [c.name, ...c.former]) {
      const k = key(name);
      if (k) byName.set(k, [...(byName.get(k) ?? []), c]);
    }
    const h = host(c.web);
    if (h && !SHARED_HOSTS.has(h)) byHost.set(h, c);
  }
  const found = new Map();
  for (const hit of hits) {
    const parsed = (hit.title || '').match(/^Launch HN:?\s*(.+?)\s*\(\s*YC\s*([A-Z])?\s*'?(\d{2})/i);
    const named = parsed ? byName.get(key(parsed[1])) ?? [] : [];
    // Names repeat across batches, so a name match must also agree on the year.
    const loose = parsed ? null : (hit.title || '').match(/^Launch HN:?\s*([^(–—:-]+?)\s*(?:[(–—:-]|$)/i);
    const only = loose ? byName.get(key(loose[1])) ?? [] : [];
    const company = named.find((c) => c.batch.slice(-2) === parsed[3]) ?? byHost.get(host(hit.url)) ?? (only.length === 1 ? only[0] : undefined);
    if (!company) continue;
    const current = found.get(company.slug);
    if (!current || (hit.points ?? 0) > current.points) found.set(company.slug, { ...hit, points: hit.points ?? 0 });
  }
  return Object.fromEntries(
    [...found]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([slug, hit]) => {
        const list = sentences(hit.story_text);
        const used = new Set();
        return [slug, {
          id: String(hit.objectID),
          title: plain(hit.title, 160),
          date: hit.created_at.slice(0, 10),
          points: hit.points,
          comments: hit.num_comments ?? 0,
          why: excerpt(list, 'why', used),
          how: excerpt(list, 'how', used),
          money: excerpt(list, 'money', used),
        }];
      }),
  );
}

export async function fetchLaunches() {
  const hits = new Map();
  const lastYear = new Date().getUTCFullYear();
  const years = Array.from({ length: lastYear - 2006 }, (_, i) => 2007 + i);
  // The API returns at most 1,000 results per query, so ask year by year.
  await Promise.all(years.map(async (year) => {
    const range = `created_at_i>=${Date.UTC(year, 0, 1) / 1000},created_at_i<${Date.UTC(year + 1, 0, 1) / 1000}`;
    for (let page = 0; ; page++) {
      const result = await fetchJson(`https://hn.algolia.com/api/v1/search_by_date?tags=launch_hn&hitsPerPage=100&page=${page}&numericFilters=${encodeURIComponent(range)}`);
      for (const hit of result.hits) hits.set(hit.objectID, hit);
      if (page + 1 >= result.nbPages) break;
    }
  }));
  if (hits.size < 1000) throw new Error(`Only ${hits.size} Launch HN posts returned`);
  return [...hits.values()];
}

export async function fetchNews(userAgent) {
  const response = await fetch('https://www.ycombinator.com/blog/feed', { headers: { 'user-agent': userAgent }, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`YC blog feed: HTTP ${response.status}`);
  const xml = await response.text();
  const read = (item, tag) => (item.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1] ?? '').replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '');
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => ({
    title: plain(read(item, 'title'), 160),
    url: read(item, 'link').trim(),
    date: new Date(read(item, 'pubDate')).toISOString().slice(0, 10),
  })).filter((n) => n.title && n.url.startsWith('https://www.ycombinator.com/'));
  if (!items.length) throw new Error('YC blog feed had no items');
  return items.slice(0, 15);
}
