import { batchShort } from './companies.mjs';
import { openFields, ORIGIN_GROUPS, origin, slugify } from './ideas.mjs';
import { bars, columns, day, layout, link, number, out, percent, plural, row } from './pages.mjs';
import { escapeHtml as e } from './text.mjs';

export const ROUTES = [
  ['closed', 'From a company that closed', 'Someone proved the problem was real enough to fund. Ask what is different now.'],
  ['gap', 'From an open gap', 'Take something that works for one group and find a group that lacks it.'],
  ['otherside', 'From the other side', 'Look at who a popular product sells to, then help the person across the table.'],
  ['move', 'Moved to a new field', 'Keep the product shape. Change the customer.'],
  ['piece', 'One piece of a bigger product', 'Do one part of a large product better for people who need only that.'],
  ['narrow', 'Made narrower', 'Shrink a crowded idea until it does one job completely.'],
];

const SECTION = [['ideas', 'Idea briefs'], ['second-chances', 'Second chances'], ['gaps', 'Open gaps'], ['origins', 'How founders found theirs'], ['lab', 'Idea lab']];
export const ideaNav = (current) => `<nav class="subnav" aria-label="Ideas">${SECTION.map(([path, label]) => `<a href="${link(path)}"${path === current ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;

const chips = (id, label, items) => `<div class="chips" id="${id}" role="group" aria-label="${label}">${items.map(([value, text]) => `<button type="button" aria-pressed="${value ? 'false' : 'true'}" data-value="${e(value)}">${e(text)}</button>`).join('')}</div>`;
const saveIdea = (id, text) => `<button type="button" class="save plain" data-save-idea="${e(id)}" data-text="${e(text)}" aria-pressed="false">Save idea</button>`;
const testIdea = (text) => `<a class="button" href="${link(`lab#${new URLSearchParams({ idea: text })}`)}">Test in the Idea lab</a>`;
export const ideaText = (idea) => `${idea.title}. For ${idea.who.charAt(0).toLowerCase()}${idea.who.slice(1)}. ${idea.first}`;

export function ideas(site) {
  const fits = [...new Set(site.ideas.flatMap((i) => i.fit))].sort();
  const routeName = Object.fromEntries(ROUTES.map(([id, name]) => [id, name]));
  return layout({
    title: 'Ideas worth testing | Batchbook',
    description: `${site.ideas.length} startup ideas worked backwards from real YC companies, each with a first version and a test you can run this week.`,
    path: 'ideas',
    section: 'ideas',
    body: `${ideaNav('ideas')}
<h1>Ideas worth testing</h1>
<p class="lead">${site.ideas.length} starting points, each worked backwards from real YC companies. AI wrote them from the patterns in this data. Nobody has proven them, so run the test before you build.</p>
<p class="links"><button type="button" class="button" id="surprise">Pick one for me</button><a href="${link('lab#mode=back')}">Work backwards from any company</a></p>
<section class="filter-pair"><div><h2 class="label">Where the idea came from</h2>${chips('idea-routes', 'Filter by where the idea came from', [['', 'All'], ...ROUTES.map(([id, name]) => [id, name])])}</div>
<div><h2 class="label">Who it suits</h2>${chips('idea-fits', 'Filter by who the idea suits', [['', 'Anyone'], ...fits.map((f) => [f, f])])}</div></section>
<p class="quiet" id="route-note" aria-live="polite"></p>
<div class="briefs" id="briefs">${site.ideas.map((i) => `<details class="brief" id="${i.id}" data-route="${i.route}" data-fit="${e(i.fit.join('|'))}"><summary><span><b>${e(i.title)}</b><span>${e(i.who)}</span></span><small>${e(routeName[i.route])}</small></summary>
<div class="brief-body"><p class="problem">${e(i.problem)}</p>
<dl class="facts"><div><dt>First version</dt><dd>${e(i.first)}</dd></div><div><dt>Why it could work</dt><dd>${e(i.why)}</dd></div><div><dt>Biggest risk</dt><dd>${e(i.risk)}</dd></div><div><dt>Test this week</dt><dd>${e(i.test)}</dd></div><div><dt>Suits</dt><dd>${e(i.fit.join(', '))}</dd></div></dl>
<h3>Companies to study first</h3><ul class="rows">${i.seen.map((s) => row(site, site.bySlug.get(s))).join('')}</ul>
<p class="links">${testIdea(ideaText(i))}${saveIdea(`brief:${i.id}`, ideaText(i))}</p></div></details>`).join('')}</div>
<section><h2>Six ways to find your own</h2><ol class="index">${ROUTES.map(([, name, about]) => `<li><div><b>${e(name)}</b><span>${e(about)}</span></div></li>`).join('')}</ol>
<p class="quiet">YC also publishes what it hopes people will build. ${out('https://www.ycombinator.com/rfs', 'Read YC’s requests for startups')}.</p></section>`,
  });
}

export function secondChances(site) {
  const industries = [...new Set(site.chances.map((x) => x.company.industry))].sort();
  return layout({
    title: 'Second chances | Batchbook',
    description: 'YC companies that closed, matched with recent companies working on something close.',
    path: 'second-chances',
    section: 'ideas',
    body: `${ideaNav('second-chances')}
<h1>Second chances</h1>
<p class="lead">${site.chances.length} companies that closed, next to recent ones working on something close. When new founders return to an old problem, ask what changed.</p>
${chips('chance-kinds', 'Filter by industry', [['', 'All'], ...industries.map((i) => [i, i])])}
<ul class="chances" id="chances">${site.chances.map(({ company: c, later }) => `<li data-kind="${e(c.industry)}"><div><a href="${link(`c/${c.slug}`)}"><b>${e(c.name)}</b></a> <small>${batchShort(c.batch)}, closed</small><p>${e(c.one)}</p><a class="quiet" href="${link(`lab#company=${encodeURIComponent(c.slug)}`)}">Work backwards from it</a></div><ul>${later.map((x) => `<li><a href="${link(`c/${x.slug}`)}"><b>${e(x.name)}</b> <small>${batchShort(x.batch)}</small></a><span>${e(x.one)}</span></li>`).join('')}</ul></li>`).join('')}</ul>
<p class="quiet">Matched by software on shared words and markets, so some pairs are loose. YC marks a company inactive without saying why. Look for the founders' own account before deciding what went wrong.</p>`,
  });
}

export function gaps(site) {
  const { approaches, fields, cells } = site.grid;
  const best = approaches.flatMap((a) => openFields(site.grid, a.name, [], 1).map((f) => ({ a: a.name, f: f.name, n: f.slugs.length, expected: f.expected }))).sort((x, y) => y.expected - x.expected).slice(0, 6);
  const cellId = (a, f) => `${slugify(a)}~${slugify(f)}`;
  return layout({
    title: 'Open gaps | Batchbook',
    description: 'A map of how YC companies work against who they serve, showing the pairings few have tried.',
    path: 'gaps',
    section: 'ideas',
    body: `${ideaNav('gaps')}
<h1>Open gaps</h1>
<p class="lead">Who companies serve, against how their product works. Darker squares have more companies than you would expect from chance. Pale ones have fewer. Choose a square to see who is there.</p>
<section><h2>Six to look at first</h2><ul class="index">${best.map((b) => `<li><a href="#${cellId(b.a, b.f)}"><b>${e(b.a)}</b><span>for ${e(b.f.toLowerCase())}: ${b.n ? plural(b.n, 'company', 'companies') : 'no company found'}</span></a></li>`).join('')}</ul></section>
<section><h2>The whole map</h2><div class="scroll grid-scroll"><table class="grid" id="grid"><thead><tr><th scope="col">Who it serves</th>${approaches.map((a) => `<th scope="col"><span>${e(a.name)}</span></th>`).join('')}</tr></thead><tbody>${fields.map((f, y) => `<tr><th scope="row">${e(f.name)} <small>${f.set.size}</small></th>${approaches.map((a, x) => {
      const { slugs, expected } = cells[y][x];
      const level = Math.min(4, Math.round((slugs.length / Math.max(expected, 0.5)) * 1.5));
      return `<td><button type="button" class="l${level}" id="${cellId(a.name, f.name)}" data-x="${x}" data-y="${y}" aria-label="${e(a.name)} for ${e(f.name)}: ${plural(slugs.length, 'company', 'companies')}">${slugs.length}</button></td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>
<ul class="legend scale"><li>Fewer than expected</li>${[0, 1, 2, 3, 4].map((l) => `<li aria-hidden="true"><i class="l${l}"></i></li>`).join('')}<li>More than expected</li></ul></section>
<section id="gap-detail" aria-live="polite"></section>
<p class="quiet">Counts come from words in each company's description and tags, so some companies are missed or misplaced. An empty square is a question to ask. It may be empty because nobody needs it, or because buyers there are hard to reach.</p>`,
  });
}

export function origins(site) {
  const stories = Object.entries(site.launches)
    .filter(([slug, l]) => l.why && site.bySlug.has(slug))
    .map(([slug, l]) => ({ c: site.bySlug.get(slug), l, kind: origin(l.why) }))
    .sort((a, b) => b.l.points - a.l.points);
  const sorted = stories.filter((s) => s.kind);
  const rest = stories.filter((s) => !s.kind);
  const item = ({ c, l, kind }) => `<li data-kind="${e(kind ?? '')}"><blockquote cite="https://news.ycombinator.com/item?id=${encodeURIComponent(l.id)}">${e(l.why)}</blockquote><p><a href="${link(`c/${c.slug}`)}"><b>${e(c.name)}</b></a> <span class="quiet">${batchShort(c.batch)}, ${c.status.toLowerCase()}. ${out(`https://news.ycombinator.com/item?id=${encodeURIComponent(l.id)}`, 'Launch post')}</span></p></li>`;
  return layout({
    title: 'How founders found their ideas | Batchbook',
    description: `${number(stories.length)} founders on why they started, in their own words, grouped by where the idea came from.`,
    path: 'origins',
    section: 'ideas',
    body: `${ideaNav('origins')}
<h1>How founders found theirs</h1>
<p class="lead">${number(stories.length)} reasons for starting, in the founders' own words. ${number(sorted.length)} of them say clearly where the idea came from.</p>
<section class="split"><div><h2>Where ideas came from</h2><p class="quiet">Software sorted these by wording and kept only clear cases. Read the counts as rough.</p></div>
<ul class="index origins-index">${ORIGIN_GROUPS.map((g) => ({ ...g, n: sorted.filter((s) => s.kind === g.name).length })).sort((a, b) => b.n - a.n).map((g) => `<li><div><b>${e(g.name)} <small>${g.n}</small></b><span>${e(g.about)}</span></div></li>`).join('')}</ul></section>
<section><h2>In their words</h2>${chips('origin-kinds', 'Filter by where the idea came from', [['', 'All sorted'], ...ORIGIN_GROUPS.map((g) => [g.name, g.name])])}
<ul class="quotes" id="origins">${sorted.map(item).join('')}</ul>
<details class="week"><summary><h2>Every other reason</h2><span>${number(rest.length)} excerpts we could not sort</span></summary><ul class="quotes">${rest.map(item).join('')}</ul></details></section>`,
  });
}

const older = (m) => (m.mature.total >= 10 ? { exited: percent(Math.round(m.mature.exited * m.mature.total), m.mature.total), closed: percent(Math.round(m.mature.closed * m.mature.total), m.mature.total) } : null);

export function marketIndex(site) {
  const { markets, all } = site.market;
  const movers = (direction, order) => markets.filter((m) => m.direction === direction).sort(order).slice(0, 6);
  const list = (items) => `<ul class="index">${items.map((m) => `<li><a href="${link(`markets/${m.slug}`)}"><b>${e(m.name)}</b><span>${m.recent} in the last two years, ${m.prior} in the two before</span></a></li>`).join('')}</ul>`;
  return layout({
    title: 'Markets | Batchbook',
    description: `${markets.length} markets YC has funded: which are rising, which are cooling and how older companies turned out.`,
    path: 'markets',
    body: `
<h1>Markets</h1>
<p class="lead">${markets.length} markets, with who entered, how the older companies ended up, and where new founders are heading.</p>
<div class="grid2"><section><h2>Rising fastest</h2>${list(movers('Rising', (a, b) => b.growth - a.growth))}</section><section><h2>Cooling most</h2>${list(movers('Cooling', (a, b) => a.growth - b.growth))}</section></div>
<section><h2>Every market</h2><div class="table-tools"><label class="sr" for="market-filter">Filter markets</label><input id="market-filter" type="search" placeholder="Filter markets" autocomplete="off">
<label for="market-sort">Sort by</label><select id="market-sort"><option value="size">Most companies</option><option value="growth">Rising fastest</option><option value="exited">Most exits</option><option value="closed">Most closures</option><option value="name">Name</option></select></div>
<div class="scroll"><table class="markets" id="markets"><thead><tr><th scope="col">Market</th><th scope="col">Companies</th><th scope="col">Last two years</th><th scope="col">Direction</th><th scope="col">Exited</th><th scope="col">Closed</th></tr></thead><tbody>${markets.map((m) => {
      const o = older(m);
      return `<tr data-name="${e(m.name.toLowerCase())}" data-size="${m.companies.length}" data-growth="${m.direction === 'Too few to say' ? -1 : m.growth.toFixed(3)}" data-exited="${o ? m.mature.exited.toFixed(4) : -1}" data-closed="${o ? m.mature.closed.toFixed(4) : -1}"><th scope="row"><a href="${link(`markets/${m.slug}`)}">${e(m.name)}</a></th><td>${number(m.companies.length)}</td><td>${m.recent}</td><td>${m.direction}</td><td>${o ? o.exited : 'Too few'}</td><td>${o ? o.closed : 'Too few'}</td></tr>`;
    }).join('')}</tbody></table></div>
<p class="quiet more">Exited and closed cover companies funded at least five years ago. Across all of YC those are ${percent(Math.round(all.mature.exited * all.mature.total), all.mature.total)} and ${percent(Math.round(all.mature.closed * all.mature.total), all.mature.total)}. Direction compares each market's share of tags in the last two years with the two years before. Many of the newest companies have no tags yet, so treat it as a hint.</p></section>`,
  });
}

export function marketPage(site, m) {
  const { all, byName } = site.market;
  const o = older(m);
  const allExited = Math.round(all.mature.exited * 100);
  const allClosed = Math.round(all.mature.closed * 100);
  const far = m.companies.filter((c) => c.status === 'Public' || c.top || c.status === 'Acquired').sort((a, b) => (b.status === 'Public') - (a.status === 'Public') || b.top - a.top || (b.team ?? 0) - (a.team ?? 0)).slice(0, 6);
  const closed = m.companies.filter((c) => c.status === 'Inactive' && c.one).slice(0, 6);
  const stories = m.companies.filter((c) => site.launches[c.slug]?.why).sort((a, b) => site.launches[b.slug].points - site.launches[a.slug].points).slice(0, 3);
  const slugs = new Set(m.companies.map((c) => c.slug));
  const related = site.ideas.filter((i) => i.seen.some((s) => slugs.has(s))).slice(0, 4);
  const since = m.byYear.find((y) => y.n)?.year;
  const years = m.byYear.filter((y) => y.year >= since);
  const lines = {
    Rising: `More founders are entering: ${m.recent} companies in the last two years, against ${m.prior} in the two before.`,
    Cooling: `Fewer founders are entering: ${m.recent} companies in the last two years, against ${m.prior} in the two before.`,
    Steady: `Interest is steady: ${m.recent} companies in the last two years, ${m.prior} in the two before.`,
    'Too few to say': `${m.recent} joined in the last two years and ${m.prior} in the two before, too few to call a trend.`,
  };
  const section = (title, note, list) => (list.length ? `<section><h2>${title}</h2>${note ? `<p class="quiet">${note}</p>` : ''}<ul class="rows">${list.map((c) => row(site, c)).join('')}</ul></section>` : '');
  return layout({
    title: `${m.name}: ${m.companies.length} YC companies | Batchbook`,
    description: `${m.companies.length} YC-funded companies in ${m.name}: who went furthest, who closed, who is new and how they sell.`,
    path: `markets/${m.slug}`,
    body: `<p class="crumb"><a href="${link('markets')}">Markets</a></p>
<h1>${e(m.name)}</h1>
<p class="lead">${number(m.companies.length)} YC companies since ${since}. ${lines[m.direction]}</p>
<p class="links"><a class="button" href="${link(`explore?market=${encodeURIComponent(m.name)}`)}">Browse all ${number(m.companies.length)}</a></p>
<div class="columns"><div>
<section><h2>Companies funded each year</h2>${columns(years, { value: (y) => y.n, format: (y) => String(y.n), label: `${m.name} companies by year from ${since}` })}</section>
${section('Who went furthest', 'Public first, then YC top companies and acquisitions, by team size.', far)}
${section('Newest', '', m.companies.filter((c) => c.status === 'Active').slice(0, 6))}
${section('Closed, and worth asking why', '', closed)}
</div><aside>
<h2>How it turned out</h2>${o ? `<dl class="facts"><div><dt>Acquired or public</dt><dd>${o.exited} <span class="quiet">all of YC: ${allExited}%</span></dd></div><div><dt>Closed</dt><dd>${o.closed} <span class="quiet">all of YC: ${allClosed}%</span></dd></div></dl><p class="quiet">From the ${plural(m.mature.total, 'company', 'companies')} funded at least five years ago.</p>` : '<p class="quiet">Fewer than ten companies here are five years old, too few to compare.</p>'}
${m.motions.length ? `<h2>How they ask you to start</h2><ul class="tally">${m.motions.map((x) => `<li><span>${e(x.name)}</span><b>${x.n}</b></li>`).join('')}</ul><p class="quiet">Judged from each homepage's main button.</p>` : ''}
<h2>Often combined with</h2><ul class="tally">${m.near.map((x) => `<li>${byName.has(x.name) ? `<a href="${link(`markets/${byName.get(x.name).slug}`)}">${e(x.name)}</a>` : `<span>${e(x.name)}</span>`}<b>${x.n}</b></li>`).join('')}</ul>
</aside></div>
${stories.length ? `<section><h2>Why founders started here</h2><ul class="quotes">${stories.map((c) => `<li><blockquote>${e(site.launches[c.slug].why)}</blockquote><p><a href="${link(`c/${c.slug}`)}"><b>${e(c.name)}</b></a> <span class="quiet">${batchShort(c.batch)}, ${day(site.launches[c.slug].date)}</span></p></li>`).join('')}</ul></section>` : ''}
${related.length ? `<section><h2>Ideas that start from these companies</h2><ul class="index">${related.map((i) => `<li><a href="${link(`ideas#${i.id}`)}"><b>${e(i.title)}</b><span>${e(i.problem)}</span></a></li>`).join('')}</ul></section>` : ''}`,
  });
}

export const howTheyStart = (site) => `<section><h2>How they ask you to start</h2><p>Share of ${number(site.stats.motionSites)} homepages whose main button we could sort.</p>${bars(site.stats.motions, { total: site.stats.motionSites, unit: 'sites' })}</section>`;

export function notebook() {
  return layout({
    title: 'Notebook | Batchbook',
    description: 'Your saved companies, ideas and notes, kept in this browser.',
    path: 'notebook',
    body: `<h1>Notebook</h1>
<p class="lead">Your ideas, saved companies and notes. They stay in this browser and are never uploaded, so make a backup if they matter.</p>
<noscript><p>The notebook needs JavaScript.</p></noscript>
<section><h2>My ideas</h2><form class="lab-mini" id="idea-form"><label for="new-idea">Write one down</label><textarea id="new-idea" rows="2" placeholder="Who has the problem, and what would you give them first?"></textarea><button class="button">Add idea</button></form><div id="my-ideas" aria-live="polite"></div></section>
<section><h2>Saved companies</h2><p class="quiet">If a saved company changes its pitch, headline or status, the change shows here after Monday's update.</p><div id="my-companies"></div></section>
<section id="compare" hidden><h2>Side by side</h2><div class="scroll" id="compare-table"></div></section>
<section><h2>Take it with you</h2><p class="links"><button type="button" class="button" id="export-md">Download as Markdown</button><button type="button" class="save plain" id="export-json">Back up</button><label class="save plain file">Restore a backup<input type="file" id="import-json" accept="application/json,.json"></label></p><p class="quiet" id="notebook-status" role="status"></p></section>`,
  });
}
