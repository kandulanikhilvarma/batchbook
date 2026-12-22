import { batchKey, batchShort } from './companies.mjs';
import { escapeHtml as e } from './text.mjs';

export const BASE = (process.env.BASE_PATH ?? '').replace(/\/$/, '');
export const SITE_URL = (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:4173')).replace(/\/$/, '');
export const REPO_URL = process.env.REPO_URL || 'https://github.com/kandulanikhilvarma/batchbook';

const numberFormat = new Intl.NumberFormat('en-US');
const dateFormat = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const number = (n) => numberFormat.format(n);
const percent = (n, of) => (of ? `${Math.round((n / of) * 100)}%` : '0%');
const plural = (n, one, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;
const day = (iso) => dateFormat.format(new Date(`${iso}T00:00:00Z`));
const link = (path) => `${BASE}/${path}`;
const out = (url, label, extra = '') => `<a href="${e(url)}" rel="noopener nofollow" target="_blank"${extra}>${label}</a>`;
const batchLabel = (c) => (batchKey(c.batch) ? batchShort(c.batch) : 'No batch');
const ink = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 140 ? '#16140f' : '#ffffff';
};

const NAV = [['explore', 'Explore'], ['patterns', 'Patterns'], ['teardowns', 'Teardowns'], ['week', 'This week'], ['lab', 'Idea lab']];

function layout({ title, description, path, body, scripts = true }) {
  const current = path.split('/')[0];
  const csp = "default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; base-uri 'none'; form-action 'self'";
  return `<!doctype html>
<html lang="en" data-base="${e(BASE)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>${e(title)}</title>
<meta name="description" content="${e(description)}">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(description)}">
<meta property="og:type" content="website">
<link rel="canonical" href="${e(`${SITE_URL}/${path}`)}">
<link rel="icon" href="${link('icon.svg')}" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="Batchbook weekly changes" href="${link('feed.xml')}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400..800&display=swap">
<link rel="stylesheet" href="${link('styles.css')}">
${scripts ? `<script src="${link('app.js')}" type="module"></script>` : ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
<a class="brand" href="${BASE}/"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 9h4v6H1zM6 5h4v10H6zM11 1h4v14h-4z"/></svg>Batchbook</a>
<nav aria-label="Main">${NAV.map(([p, l]) => `<a href="${link(p)}"${current === p ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
</header>
<main id="main">${body}</main>
<footer class="foot">
<p>Batchbook is an independent project. It is not affiliated with or endorsed by Y Combinator.</p>
<p><a href="${link('about')}">Sources and limits</a> <a href="${link('feed.xml')}">RSS feed</a> ${out(REPO_URL, 'Code and data on GitHub')}</p>
</footer>
</body>
</html>`;
}

const tile = (c, color) => {
  const style = color ? ` style="background:${color};color:${ink(color)}"` : '';
  return `<span class="tile" aria-hidden="true"${style}>${e([...c.name.replace(/[^\p{L}\p{N}]/gu, '')][0]?.toUpperCase() ?? '?')}</span>`;
};

const row = (site, c, note) => `<li><a class="row" href="${link(`c/${c.slug}`)}">${tile(c, site.sites[c.slug]?.colors[0])}<span class="row-main"><b>${e(c.name)}</b><span>${note ?? e(c.one || 'No description published')}</span></span><span class="row-meta">${e(batchLabel(c))}</span></a></li>`;

const rows = (site, slugs, limit = Infinity) => {
  const list = slugs.map((s) => site.bySlug.get(s)).filter(Boolean);
  const more = list.length - limit;
  return `<div><ul class="rows">${list.slice(0, limit).map((c) => row(site, c)).join('')}</ul>${more > 0 ? `<p class="quiet more">And ${number(more)} more.</p>` : ''}</div>`;
};

const changeRows = (site, list, limit) => {
  const known = list.filter((x) => site.bySlug.has(x.slug));
  const render = (part) => part.map((x) => row(site, site.bySlug.get(x.slug), `<del>${e(x.from)}</del> <ins>${e(x.to)}</ins>`)).join('');
  const rest = known.slice(limit);
  return `<ul class="rows changes">${render(known.slice(0, limit))}</ul>${rest.length ? `<details><summary>Show ${number(rest.length)} more</summary><ul class="rows changes">${render(rest)}</ul></details>` : ''}`;
};

export function home(site) {
  const { stats, updates, teardowns } = site;
  const latest = updates[0];
  const exits = latest.status.filter((s) => ['Acquired', 'Public'].includes(s.to)).length;
  const closed = latest.status.filter((s) => s.to === 'Inactive').length;
  const newest = stats.batches.findLast((b) => site.companies.filter((c) => c.batch === b).length >= 20);
  return layout({
    title: 'Batchbook: learn from every YC company',
    description: `Search ${number(site.companies.length)} YC-funded companies: what they built, why the founders started, how their sites are designed, and what changed this week.`,
    path: '',
    body: `
<section class="hero">
<h1>${number(site.companies.length)} startups YC funded, and what you can learn from each.</h1>
<form class="search" action="${link('explore')}" role="search"><label class="sr" for="q">Search companies</label><input id="q" name="q" type="search" placeholder="Search a company, market or tool" autocomplete="off"><button>Search</button></form>
</section>
<section class="wall" aria-labelledby="wall-title">
<div class="wall-head"><div><h2 id="wall-title">Every company, by batch</h2><p>One square per company. Point at one to see it, or light up a theme.</p></div>
<div class="chips" id="wall-themes" role="group" aria-label="Highlight a theme">${['AI', 'Developer Tools', 'Fintech', 'Healthcare', 'Robotics', 'Open Source', 'Marketplace', 'Climate'].map((t) => `<button type="button" aria-pressed="false" data-theme="${t}">${t}</button>`).join('')}</div></div>
<div class="wall-plot"><canvas id="wall" role="img" aria-label="Chart of every company grouped by year of batch, from ${stats.byYear[0].year} to ${stats.byYear.at(-1).year}. The same data is on the Patterns and Explore pages."></canvas><div id="wall-tip" class="tip" hidden></div></div>
<ul class="legend" id="wall-legend"><li><i class="s-active"></i>Active ${number(stats.status.Active)}</li><li><i class="s-acquired"></i>Acquired ${number(stats.status.Acquired)}</li><li><i class="s-public"></i>Public ${number(stats.status.Public)}</li><li><i class="s-inactive"></i>Inactive ${number(stats.status.Inactive)}</li></ul>
<p class="legend-note" id="wall-count" aria-live="polite"></p>
</section>
<section class="split">
<div><h2>Teardowns</h2><p class="lead">How ${teardowns.length} standout companies started, what they built first, and what to borrow. Every claim links to its source.</p><p><a class="button" href="${link('teardowns')}">Read the teardowns</a></p></div>
<ol class="index">${teardowns.slice(0, 6).map((t) => `<li><a href="${link(`teardowns/${t.slug}`)}"><b>${e(site.bySlug.get(t.slug).name)}</b><span>${e(t.title)}</span></a></li>`).join('')}</ol>
</section>
<section class="split">
<div><h2>What changed</h2><p class="lead">Week to ${day(latest.date)}: ${plural(latest.added.length, 'new company', 'new companies')}, ${plural(exits, 'exit')}, ${closed} marked inactive and ${plural(latest.pitch.length, 'rewritten pitch', 'rewritten pitches')}.</p><p><a class="button" href="${link('week')}">See every change</a></p></div>
${rows(site, latest.added, 6)}
</section>
<section class="split">
<div><h2>Test your own idea</h2><p class="lead">Describe it in a sentence. The Idea lab finds the closest YC companies and shows how many are still going.</p></div>
<form class="lab-mini" id="lab-mini" action="${link('lab')}"><label for="idea">Your idea</label><textarea id="idea" rows="3" placeholder="An app that helps small clinics handle insurance claims"></textarea><button class="button">Find similar companies</button></form>
</section>
<section><h2>Latest batch: ${e(newest)}</h2>${rows(site, site.companies.filter((c) => c.batch === newest).map((c) => c.slug), 8)}<p><a class="button" href="${link(`explore?batch=${encodeURIComponent(newest)}`)}">Browse the batch</a></p></section>`,
  });
}

export function explore(site) {
  const { stats } = site;
  const options = (list) => list.map((v) => `<option>${e(v)}</option>`).join('');
  return layout({
    title: 'Explore companies | Batchbook',
    description: `Filter ${number(site.companies.length)} YC-funded companies by batch, industry, status, font or stack.`,
    path: 'explore',
    body: `
<h1>Explore companies</h1>
<form class="filters" id="filters" role="search">
<label class="wide">Search<input name="q" type="search" placeholder="Name, market, tag or tool" autocomplete="off"></label>
<label>Batch<select name="batch"><option value="">All batches</option>${options([...stats.batches].reverse())}</select></label>
<label>Industry<select name="industry"><option value="">All industries</option>${options(stats.industries.map((i) => i.name))}</select></label>
<label>Status<select name="status"><option value="">Any status</option>${options(['Active', 'Public', 'Acquired', 'Inactive'])}</select></label>
<label>Sort<select name="sort"><option value="">Newest batch</option><option value="oldest">Oldest batch</option><option value="team">Largest team</option><option value="name">Name</option></select></label>
<div class="checks"><label><input type="checkbox" name="story" value="1"> Has founder story</label><label><input type="checkbox" name="top" value="1"> YC top companies</label><label><input type="checkbox" name="saved" value="1"> Saved by me</label></div>
</form>
<div class="result-bar"><p id="count" aria-live="polite">Loading companies…</p><div id="active-filters" class="chips"></div></div>
<ul class="rows" id="results"></ul>
<p><button type="button" class="button" id="more" hidden>Show more</button></p>
<noscript><p>Filtering needs JavaScript. You can still open any company from the <a href="${link('sitemap.xml')}">full list of pages</a>.</p></noscript>`,
  });
}

const swatches = (colors) => `<ul class="swatches">${colors.map((c) => `<li><button type="button" data-copy="${c}" style="background:${c};color:${ink(c)}" aria-label="Copy color ${c}">${c}</button></li>`).join('')}</ul>`;

function homepageSection(c, s) {
  if (!s) {
    const why = !c.web ? 'No website is listed.' : c.status === 'Inactive' ? 'Closed companies are not scanned, because their domains are often resold.' : 'The page could not be read automatically: it was offline, blocked bots, or moved to another company.';
    return `<section><h2>Homepage design</h2><p class="quiet">${why}</p></section>`;
  }
  const facts = [
    ['Headline', s.h1 && e(s.h1)],
    ['Description', s.desc && e(s.desc)],
    ['Main button', s.cta && `<a href="${link(`explore?cta=${encodeURIComponent(s.cta)}`)}">${e(s.cta)}</a>`],
    ['Fonts', s.fonts.length && s.fonts.map((f) => `<a href="${link(`explore?font=${encodeURIComponent(f)}`)}">${e(f)}</a>`).join(', ')],
    ['Tools found', s.tech.length && s.tech.map((t) => `<a href="${link(`explore?tech=${encodeURIComponent(t)}`)}">${e(t)}</a>`).join(', ')],
    ['Served by', s.hosting && e(s.hosting)],
    ['Links to', s.pages.length && e(s.pages.join(', '))],
  ].filter(([, v]) => v);
  return `<section><h2>Homepage design</h2>
<div class="design">${s.image ? `<img class="shot" src="${e(s.image)}" alt="Preview image published by ${e(c.name)}" loading="lazy" referrerpolicy="no-referrer">` : ''}
<div>${s.colors.length ? `<h3>Most used colors</h3>${swatches(s.colors)}` : ''}<dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div></div>
<p class="quiet">Read automatically from the public homepage. It can miss things loaded later, and shows website tools, not the product's internal systems.</p></section>`;
}

function storySection(c, l) {
  const search = `https://hn.algolia.com/?q=${encodeURIComponent(`${c.name} YC`)}`;
  if (!l) return `<section><h2>Founder story</h2><p class="quiet">No Launch HN post matched this company. ${out(search, 'Search Hacker News')} for other posts.</p></section>`;
  const post = `https://news.ycombinator.com/item?id=${encodeURIComponent(l.id)}`;
  const parts = [['Why they started', l.why], ['How it works', l.how], ['How it makes money', l.money]].filter(([, v]) => v);
  return `<section><h2>Founder story</h2>${parts.map(([k, v]) => `<div class="quote"><h3>${k}</h3><blockquote cite="${e(post)}">${e(v)}</blockquote></div>`).join('')}
<p>${out(post, 'Read the full launch post')} <span class="quiet">${day(l.date)}, ${plural(l.points, 'point')}, ${plural(l.comments, 'comment')}.${parts.length ? ' Excerpts were picked automatically from the founders’ post.' : ''}</span></p></section>`;
}

export function company(site, c, similar, history) {
  const s = site.sites[c.slug];
  const l = site.launches[c.slug];
  const t = site.teardowns.find((x) => x.slug === c.slug);
  const links = [
    c.web && out(c.web, c.status === 'Inactive' ? 'Old website (may be resold)' : 'Website', ' class="button"'),
    out(s?.links.linkedin ?? `https://www.linkedin.com/search/results/companies/?keywords=${encodeURIComponent(c.name)}`, s?.links.linkedin ? 'LinkedIn' : 'Find on LinkedIn'),
    out(`https://www.linkedin.com/search/results/content/?keywords=${encodeURIComponent(`"${c.name}" YC`)}`, 'LinkedIn posts'),
    s?.links.x && out(s.links.x, 'X'),
    s?.links.github && out(s.links.github, 'GitHub'),
    out(`https://www.ycombinator.com/companies/${encodeURIComponent(c.slug)}`, 'Founders on YC'),
  ].filter(Boolean);
  const extras = [c.application && 'application answers', c.appVideo && 'an application video', c.demoVideo && 'a Demo Day video'].filter(Boolean);
  const facts = [
    ['Batch', batchKey(c.batch) ? `<a href="${link(`explore?batch=${encodeURIComponent(c.batch)}`)}">${e(c.batch)}</a>` : 'Not listed'],
    ['Status', e(c.status)],
    ['Industry', `<a href="${link(`explore?industry=${encodeURIComponent(c.industry)}`)}">${e(c.industry)}</a>${c.sub && c.sub !== c.industry ? `, ${e(c.sub)}` : ''}`],
    ['Team', c.team ? plural(c.team, 'person', 'people') : ''],
    ['Location', e(c.loc)],
    ['Formerly', e(c.former.join(', '))],
    ['Hiring', c.hiring ? 'Yes, according to YC' : ''],
    ['Tags', c.tags.map((x) => `<a href="${link(`explore?q=${encodeURIComponent(x)}`)}">${e(x)}</a>`).join(', ')],
  ].filter(([, v]) => v);
  const kinds = { status: 'Status', pitch: 'Pitch', renamed: 'Name', headlines: 'Homepage headline' };
  return layout({
    title: `${c.name} (YC ${batchLabel(c)}) | Batchbook`,
    description: c.one || `${c.name}: facts, founder story and homepage design.`,
    path: `c/${c.slug}`,
    body: `
<article class="company">
<header class="company-head">${tile(c, s?.colors[0])}<div><h1>${e(c.name)}</h1><p class="lead">${e(c.one || 'No description published.')}</p></div><button type="button" class="save" data-save="${e(c.slug)}" aria-pressed="false">Save</button></header>
<p class="links">${links.join('')}</p>
${t ? `<p class="callout"><a href="${link(`teardowns/${c.slug}`)}"><b>Teardown:</b> ${e(t.title)}</a></p>` : ''}
<div class="columns"><div>
${storySection(c, l)}
${homepageSection(c, s)}
${history.length ? `<section><h2>Recent changes</h2><ul class="log">${history.slice(0, 8).map((h) => `<li><span>${day(h.date)}, ${kinds[h.kind].toLowerCase()}</span><del>${e(h.from)}</del> <ins>${e(h.to)}</ins></li>`).join('')}</ul></section>` : ''}
</div><aside><h2>Facts</h2><dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
${extras.length ? `<p>YC's page has ${e(extras.join(' and '))} from the founders. ${out(`https://www.ycombinator.com/companies/${encodeURIComponent(c.slug)}`, 'Open it')}</p>` : ''}
<p class="quiet">Data updated ${day(site.meta.updated)}.</p></aside></div>
${similar.length ? `<section><h2>Similar companies</h2><ul class="rows">${similar.map((x) => row(site, x)).join('')}</ul></section>` : ''}
</article>`,
  });
}

function bars(items, { total, href, unit = 'companies', colour }) {
  const max = Math.max(1, ...items.map((i) => i.n));
  return `<ul class="bars">${items.map((i) => {
    const label = href ? `<a href="${e(href(i))}">${e(i.name)}</a>` : e(i.name);
    return `<li title="${e(i.name)}: ${number(i.n)} ${unit}"><span class="bar-label">${label}</span><span class="bar-track"><i style="width:${((i.n / max) * 100).toFixed(1)}%${colour ? `;background:${colour(i)}` : ''}"></i></span><span class="bar-value">${total ? percent(i.n, total) : number(i.n)}</span></li>`;
  }).join('')}</ul>`;
}

function columns(items, { value, format, label }) {
  const max = Math.max(...items.map(value));
  return `<div class="cols" role="img" aria-label="${e(label)}">${items.map((i) => `<div title="${i.year}: ${e(format(i))}"><div><div><span style="bottom:${((value(i) / max) * 100).toFixed(1)}%">${e(format(i))}</span><i style="height:${((value(i) / max) * 100).toFixed(1)}%"></i></div></div><b>${String(i.year).slice(2)}</b></div>`).join('')}</div>`;
}

export function patterns(site) {
  const { stats } = site;
  const HUE = { Red: '#d64545', Orange: '#e8702a', Yellow: '#d3a417', Green: '#2f9e5b', Teal: '#1f9aa0', Blue: '#3b6fd4', Purple: '#7a55d0', Pink: '#cc4f9b' };
  const topHue = [...stats.hues].sort((a, b) => b.n - a.n)[0];
  const coloured = stats.hues.reduce((n, h) => n + h.n, 0);
  const full = stats.byYear.filter((y) => y.total >= 10);
  const recent = full.filter((y) => y.total >= 100).at(-1);
  const old = full.filter((y) => y.year <= recent.year - 8);
  const exitBest = [...old].sort((a, b) => b.exits / b.total - a.exits / a.total)[0];
  const q = (key) => (i) => link(`explore?${key}=${encodeURIComponent(i.name)}`);
  return layout({
    title: 'Patterns | Batchbook',
    description: 'What YC companies have in common: markets, outcomes, fonts, colors, tools and calls to action.',
    path: 'patterns',
    body: `
<h1>Patterns</h1>
<p class="lead">What shows up again and again across ${number(site.companies.length)} companies and ${number(stats.sites)} homepages.</p>
<section><h2>${percent(recent.ai, recent.total)} of ${recent.year} companies are tagged as AI</h2><p>Share of each year's companies with an AI or machine learning tag.</p>${columns(full, { value: (y) => y.ai / y.total, format: (y) => percent(y.ai, y.total), label: `Share of AI companies by year, reaching ${percent(recent.ai, recent.total)} in ${recent.year}` })}</section>
<section><h2>Older batches show how it usually ends</h2><p>Share of each year's companies that were acquired or went public. ${exitBest.year} leads among batches at least eight years old, at ${percent(exitBest.exits, exitBest.total)}. Recent years are low because exits take time.</p>${columns(full, { value: (y) => y.exits / y.total, format: (y) => percent(y.exits, y.total), label: 'Share of companies acquired or public by year' })}</section>
<div class="grid2">
<section><h2>Industries</h2><p>Companies in each industry, all batches.</p>${bars(stats.industries, { href: q('industry') })}</section>
<section><h2>Tools on the homepage</h2><p>Share of ${number(stats.sites)} sites where each was found.</p>${bars(stats.tech, { total: stats.sites, href: q('tech'), unit: 'sites' })}</section>
<section><h2>Fonts</h2><p>Share of sites naming each font. System fonts are left out.</p>${bars(stats.fonts, { total: stats.sites, href: q('font'), unit: 'sites' })}</section>
<section><h2>Main button wording</h2><p>The most repeated action on each homepage.</p>${bars(stats.cta, { href: q('cta'), unit: 'sites' })}</section>
<section><h2>${topHue.name} is the most common accent</h2><p>Hue of the most used strong color, across ${number(coloured)} sites. ${percent(stats.dark, stats.withBackground)} of sites with a readable background are dark.</p>${bars(stats.hues, { total: coloured, unit: 'sites', colour: (i) => HUE[i.name] })}</section>
<section><h2>What homepages link to</h2><p>Share of sites with a link to each kind of page.</p>${bars(stats.pages, { total: stats.sites, unit: 'sites' })}</section>
</div>
<section><h2>The numbers by year</h2><div class="scroll"><table><thead><tr><th>Year</th><th>Companies</th><th>AI</th><th>Acquired or public</th><th>Inactive</th></tr></thead><tbody>${stats.byYear.map((y) => `<tr><th>${y.year}</th><td>${number(y.total)}</td><td>${number(y.ai)}</td><td>${number(y.exits)}</td><td>${number(y.inactive)}</td></tr>`).join('')}</tbody></table></div></section>`,
  });
}

export function teardownIndex(site) {
  return layout({
    title: 'Teardowns | Batchbook',
    description: 'How standout YC companies started, what they built first and what to borrow, with sources.',
    path: 'teardowns',
    body: `<h1>Teardowns</h1><p class="lead">Origin, first version, architecture and growth. Written by AI from the linked sources, many by the founders themselves.</p>
<ol class="index big">${site.teardowns.map((t) => `<li><a href="${link(`teardowns/${t.slug}`)}"><b>${e(site.bySlug.get(t.slug).name)} <small>${e(batchLabel(site.bySlug.get(t.slug)))}</small></b><span><strong>${e(t.title)}</strong>${e(t.lede)}</span></a></li>`).join('')}</ol>`,
  });
}

export function teardown(site, t) {
  const c = site.bySlug.get(t.slug);
  const s = site.sites[t.slug];
  const cite = (i) => `<a class="cite" href="#source-${i + 1}" aria-label="Source ${i + 1}">${i + 1}</a>`;
  const facts = (list) => list.map(([text, i]) => `<p>${e(text)}${cite(i)}</p>`).join('');
  const at = site.teardowns.indexOf(t);
  const next = site.teardowns[(at + 1) % site.teardowns.length];
  return layout({
    title: `${c.name} teardown: ${t.title} | Batchbook`,
    description: t.lede,
    path: `teardowns/${t.slug}`,
    body: `
<article class="teardown">
<p class="crumb"><a href="${link('teardowns')}">Teardowns</a></p>
<h1>${e(c.name)}: ${e(t.title.charAt(0).toLowerCase() + t.title.slice(1))}</h1>
<p class="lead">${e(t.lede)}</p>
<p class="links">${c.web ? out(c.web, 'Open the product', ' class="button"') : ''}<a href="${link(`c/${c.slug}`)}">Company page</a></p>
<section><h2>Why they built it</h2>${facts(t.why)}</section>
<section><h2>How they built it</h2>${facts(t.how)}</section>
<section><h2>The parts</h2><ol class="stack">${t.stack.map(([name, role, i]) => `<li><b>${e(name)}</b><span>${e(role)}${cite(i)}</span></li>`).join('')}</ol></section>
<section><h2>How it spread</h2>${facts(t.growth)}</section>
<section class="borrow"><h2>What to borrow</h2><ul>${t.borrow.map((b) => `<li>${e(b)}</li>`).join('')}</ul><p class="quiet">Our reading of the story, not the founders' words.</p></section>
${s?.colors.length || s?.h1 ? `<section><h2>How the site looks now</h2>${s.h1 ? `<p>Headline: ${e(s.h1)}</p>` : ''}${s.colors.length ? swatches(s.colors) : ''}<p><a href="${link(`c/${c.slug}`)}">Full homepage breakdown</a></p></section>` : ''}
<section><h2>Sources</h2><ol class="sources">${t.sources.map(([title, url], i) => `<li id="source-${i + 1}">${out(url, e(title))}</li>`).join('')}</ol></section>
<p class="next"><a href="${link(`teardowns/${next.slug}`)}">Next: ${e(site.bySlug.get(next.slug).name)}</a></p>
</article>`,
  });
}

export function week(site) {
  const section = (title, count, body) => (count ? `<h3>${title} <small>${number(count)}</small></h3>${body}` : '');
  return layout({
    title: 'This week | Batchbook',
    description: 'New YC companies, exits, shutdowns, rewritten pitches and launches, refreshed every week.',
    path: 'week',
    body: `<h1>This week</h1><p class="lead">What changed in the public record since the week before. Checked every Monday.</p>
<div class="columns"><div>${site.updates.slice(0, 8).map((u, i) => {
    const inner = [
      section('New companies', u.added.length, rows(site, u.added, 20)),
      section('Status changes', u.status.length, changeRows(site, u.status, 20)),
      section('New launch posts', (u.launches ?? []).length, rows(site, u.launches ?? [], 10)),
      section('Rewritten pitches', u.pitch.length, changeRows(site, u.pitch, 8)),
      section('Rewritten homepage headlines', (u.headlines ?? []).length, changeRows(site, u.headlines ?? [], 8)),
      section('Renamed', u.renamed.length, changeRows(site, u.renamed, 10)),
    ].join('') || '<p>No changes found.</p>';
    return i === 0 ? `<section class="week"><h2>Week to ${day(u.date)}</h2>${inner}</section>` : `<details class="week"><summary><h2>Week to ${day(u.date)}</h2><span>${number(u.added.length)} new, ${number(u.status.length)} status changes</span></summary>${inner}</details>`;
  }).join('')}</div>
<aside><h2>From the YC blog</h2><ul class="news">${site.news.slice(0, 10).map((n) => `<li>${out(n.url, e(n.title))}<span>${day(n.date)}</span></li>`).join('')}</ul></aside></div>`,
  });
}

export function lab() {
  return layout({
    title: 'Idea lab | Batchbook',
    description: 'Describe a startup idea and see the closest YC companies, how they turned out and what to ask next.',
    path: 'lab',
    body: `<h1>Idea lab</h1><p class="lead">Describe what you want to build. You'll see the closest YC companies and how they turned out. Your text stays in this browser.</p>
<form class="lab" id="lab"><label for="idea">Your idea</label><textarea id="idea" name="idea" rows="4" placeholder="A tool that helps restaurants forecast ingredients and cut food waste"></textarea><button class="button">Find similar companies</button></form>
<div id="lab-results" aria-live="polite"></div>
<noscript><p>The Idea lab runs in your browser and needs JavaScript.</p></noscript>`,
  });
}

export function about(site) {
  return layout({
    title: 'Sources and limits | Batchbook',
    description: 'Where Batchbook data comes from, how it is updated and what it cannot tell you.',
    path: 'about',
    body: `<article class="prose"><h1>Sources and limits</h1>
<p>Batchbook helps builders learn from companies funded by Y Combinator. It is an independent project with no link to YC. Company names and marks belong to their owners.</p>
<h2>Where the data comes from</h2>
<ul>
<li><b>Company facts</b> come from the open ${out('https://github.com/yc-oss/api', 'yc-oss dataset')}. We keep facts and one-line descriptions, and link to YC for the rest.</li>
<li><b>Founder stories</b> are short excerpts from “Launch HN” posts, found through the ${out('https://hn.algolia.com/api', 'Hacker News search API')}. Software picks the sentences, so read the full post before relying on one.</li>
<li><b>Homepage design</b> is read from each company's own public page. The reader identifies itself as BatchbookBot and obeys robots.txt.</li>
<li><b>Teardowns</b> were written by AI from the sources listed on each page.</li>
</ul>
<h2>What it cannot tell you</h2>
<ul>
<li><b>Why YC chose a company.</b> YC rarely says. We show what founders said about their reasons instead.</li>
<li><b>Private architecture.</b> Tools found on a homepage run the website, not necessarily the product.</li>
<li><b>LinkedIn posts.</b> LinkedIn does not allow copying them, so each company page links to a search instead.</li>
<li><b>Everything founders wrote.</b> ${number(Object.keys(site.launches).length)} of ${number(site.companies.length)} companies have a matching launch post.</li>
</ul>
<h2>How it stays current</h2>
<p>A scheduled job runs every Monday. It collects the data, compares it with last week, tests it and publishes the site. If a source returns bad data, the job stops and the last good version stays online. Last update: ${day(site.meta.updated)}.</p>
<h2>Corrections and removal</h2>
<p>${out(`${REPO_URL}/issues`, 'Open an issue on GitHub')} to correct a record or remove your company's homepage data. Blocking BatchbookBot in robots.txt also removes it at the next update.</p></article>`,
  });
}

export function notFound() {
  return layout({ title: 'Page not found | Batchbook', description: 'This page does not exist.', path: '404', body: `<h1>Page not found</h1><p class="lead">The company may have been renamed or removed.</p><p class="more"><a class="button" href="${link('explore')}">Search companies</a></p>` });
}

export function feed(site) {
  const items = site.updates.slice(0, 12).map((u) => {
    const names = u.added.map((s) => site.bySlug.get(s)?.name).filter(Boolean);
    const text = `${plural(u.added.length, 'new company', 'new companies')}, ${plural(u.status.length, 'status change')}, ${plural(u.pitch.length, 'rewritten pitch', 'rewritten pitches')}.${names.length ? ` New: ${names.slice(0, 20).join(', ')}.` : ''}`;
    return `<item><title>Week to ${day(u.date)}</title><link>${e(`${SITE_URL}/week`)}</link><guid isPermaLink="false">batchbook-${u.date}</guid><pubDate>${new Date(`${u.date}T12:00:00Z`).toUTCString()}</pubDate><description>${e(text)}</description></item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Batchbook: weekly changes</title><link>${e(SITE_URL)}</link><description>What changed among YC-funded companies each week.</description>${items.join('')}</channel></rss>`;
}

export function sitemap(site) {
  const paths = ['', ...NAV.map(([p]) => p), 'about', ...site.teardowns.map((t) => `teardowns/${t.slug}`), ...site.companies.map((c) => `c/${c.slug}`)];
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${e(`${SITE_URL}/${p}`)}</loc></url>`).join('')}</urlset>`;
}
