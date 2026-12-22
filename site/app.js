export const BASE = document.documentElement.dataset.base;
export const $ = (selector, root = document) => root.querySelector(selector);
const STATUS = ['Active', 'Acquired', 'Public', 'Inactive'];
const FIELDS = ['slug', 'name', 'one', 'batch', 'status', 'industry', 'tags', 'story', 'color', 'team', 'top', 'fonts', 'tech', 'cta'];
const SEASON = { Winter: 1, Spring: 2, Summer: 3, Fall: 4 };
const LETTER = { Winter: 'W', Spring: 'X', Summer: 'S', Fall: 'F' };

const batchKey = (b) => {
  const [season, year] = b.split(' ');
  return Number(year) * 10 + (SEASON[season] ?? 0) || 0;
};
export const batchShort = (b) => {
  const [season, year] = b.split(' ');
  return LETTER[season] ? `${LETTER[season]}${year.slice(2)}` : 'No batch';
};

let loading;
export function loadIndex() {
  loading ??= fetch(`${BASE}/index.json`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((list) => list.map((values) => Object.fromEntries(FIELDS.map((f, i) => [f, values[i]]))));
  return loading;
}

export const saved = {
  read() {
    try {
      return new Set(JSON.parse(localStorage.getItem('batchbook:saved') ?? '[]'));
    } catch {
      return new Set();
    }
  },
  toggle(slug) {
    const set = saved.read();
    set.has(slug) ? set.delete(slug) : set.add(slug);
    try {
      localStorage.setItem('batchbook:saved', JSON.stringify([...set]));
    } catch {
      return false;
    }
    return set.has(slug);
  },
};

export function node(tag, props = {}, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

function readableInk(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 140 ? '#16140f' : '#ffffff';
}

function paintSave(button, on) {
  button.setAttribute('aria-pressed', String(on));
  button.textContent = on ? 'Saved' : 'Save';
}

function saveButton(company, on) {
  const button = node('button', { type: 'button', className: 'save' });
  button.dataset.save = company.slug;
  button.setAttribute('aria-label', `Save ${company.name}`);
  paintSave(button, on);
  return button;
}

export function companyRow(c, set) {
  const tile = node('span', { className: 'tile', textContent: ([...c.name.replace(/[^\p{L}\p{N}]/gu, '')][0] ?? '?').toUpperCase() });
  tile.setAttribute('aria-hidden', 'true');
  if (c.color) Object.assign(tile.style, { background: c.color, color: readableInk(c.color) });
  const meta = node('span', { className: 'row-meta' }, batchShort(c.batch));
  if (c.status !== 'Active') meta.append(node('em', { textContent: c.status }));
  const main = node('span', { className: 'row-main' }, node('b', { textContent: c.name }), node('span', { textContent: c.one || 'No description published' }));
  return node('li', {}, node('a', { className: 'row', href: `${BASE}/c/${c.slug}` }, tile, main, meta), saveButton(c, set.has(c.slug)));
}

document.addEventListener('click', async (event) => {
  const save = event.target.closest('[data-save]');
  if (save) paintSave(save, saved.toggle(save.dataset.save));
  const copy = event.target.closest('[data-copy]');
  if (copy) {
    const value = copy.dataset.copy;
    try {
      await navigator.clipboard.writeText(value);
      copy.textContent = 'Copied';
    } catch {
      copy.textContent = 'Not copied';
    }
    setTimeout(() => (copy.textContent = copy.dataset.label ?? value), 1200);
  }
});
{
  const set = saved.read();
  for (const button of document.querySelectorAll('[data-save]')) paintSave(button, set.has(button.dataset.save));
}
document.addEventListener('error', (event) => {
  if (event.target.classList?.contains('shot')) event.target.remove();
}, true);
for (const image of document.querySelectorAll('.shot')) if (image.complete && !image.naturalWidth) image.remove();

async function startWall(canvas) {
  const companies = await loadIndex();
  const tip = $('#wall-tip');
  const note = $('#wall-count');
  const context = canvas.getContext('2d');
  const order = Object.fromEntries(['Public', 'Acquired', 'Active', 'Inactive'].map((s, i) => [s, i]));
  const years = new Map();
  for (const c of companies) {
    const year = Math.floor(batchKey(c.batch) / 10);
    if (year) years.set(year, [...(years.get(year) ?? []), c]);
  }
  const columns = [...years].sort((a, b) => a[0] - b[0]);
  for (const [, list] of columns) list.sort((a, b) => order[a.status] - order[b.status]);
  const tallest = Math.max(...columns.map(([, list]) => list.length));
  let theme = null;
  let layout;
  let hovered = null;

  const matches = (c) => !theme || c.tags.some((t) => t === theme || (theme === 'AI' && /\b(AI|Machine Learning|Artificial Intelligence)\b/.test(t)));

  function draw() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const css = getComputedStyle(document.documentElement);
    const colour = Object.fromEntries(STATUS.map((s) => [s, css.getPropertyValue(`--${s.toLowerCase()}`).trim()]));
    const plot = height - 22;
    const slot = width / columns.length;
    let across = 1;
    let cell = 0;
    for (let n = 1; n <= 14; n++) {
      const size = Math.min((slot - 4) / n, plot / Math.ceil(tallest / n));
      if (size > cell) [across, cell] = [n, size];
    }
    const gap = cell > 4 ? 1 : 0.5;
    layout = { slot, across, cell, plot };
    context.clearRect(0, 0, width, height);
    context.font = `500 ${slot < 26 ? 11 : 13}px "Hanken Grotesk", system-ui, sans-serif`;
    context.textAlign = 'left';
    columns.forEach(([year, list], x) => {
      list.forEach((c, i) => {
        const on = matches(c);
        context.globalAlpha = on ? 1 : 0.13;
        context.fillStyle = c === hovered ? css.getPropertyValue('--accent') : colour[c.status];
        context.fillRect(x * slot + (i % across) * cell, plot - (Math.floor(i / across) + 1) * cell, cell - gap, cell - gap);
      });
      context.globalAlpha = 1;
      context.fillStyle = css.getPropertyValue('--soft');
      context.fillText(slot < 36 ? String(year).slice(2) : String(year), x * slot, height - 5);
    });
    if (hovered) {
      const x = columns.findIndex(([, list]) => list.includes(hovered));
      const i = columns[x][1].indexOf(hovered);
      context.fillStyle = css.getPropertyValue('--accent');
      const size = Math.max(cell + 4, 9);
      context.fillRect(x * slot + ((i % across) + 0.5) * cell - size / 2, plot - (Math.floor(i / across) + 0.5) * cell - size / 2, size, size);
    }
  }

  function at(event) {
    const box = canvas.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    const column = Math.floor(x / layout.slot);
    const across = Math.min(layout.across - 1, Math.floor((x - column * layout.slot) / layout.cell));
    const up = Math.floor((layout.plot - y) / layout.cell);
    if (up < 0 || !columns[column]) return null;
    return columns[column][1][up * layout.across + across] ?? null;
  }

  function show(event) {
    const c = at(event);
    if (c !== hovered) {
      hovered = c;
      requestAnimationFrame(draw);
    }
    tip.hidden = !c;
    if (!c) return;
    tip.replaceChildren(node('b', { textContent: c.name }), c.one || 'No description published', node('br'), `${c.batch}, ${c.status.toLowerCase()}`);
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    tip.style.left = `${Math.max(0, Math.min(box.width - tip.offsetWidth, x > box.width / 2 ? x - tip.offsetWidth - 14 : x + 14))}px`;
    tip.style.top = `${Math.max(0, Math.min(box.height - tip.offsetHeight, event.clientY - box.top - tip.offsetHeight / 2))}px`;
  }

  canvas.addEventListener('pointermove', show);
  canvas.addEventListener('pointerleave', () => {
    hovered = null;
    tip.hidden = true;
    draw();
  });
  let touched = null;
  canvas.addEventListener('click', (event) => {
    const c = at(event);
    if (!c) return;
    // On touch screens the first tap shows the name and a second tap opens it.
    if (event.pointerType === 'touch' && touched !== c) {
      touched = c;
      show(event);
      return;
    }
    location.href = `${BASE}/c/${c.slug}`;
  });
  $('#wall-themes').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    theme = theme === button.dataset.theme ? null : button.dataset.theme;
    for (const b of $('#wall-themes').children) b.setAttribute('aria-pressed', String(b.dataset.theme === theme));
    const lit = companies.filter(matches);
    const active = lit.filter((c) => c.status === 'Active').length;
    note.replaceChildren();
    if (theme) note.append(`${lit.length.toLocaleString('en-US')} companies, ${Math.round((active / lit.length) * 100)}% still active. `, node('a', { href: `${BASE}/explore?q=${encodeURIComponent(theme)}`, textContent: `Browse ${theme}` }));
    draw();
  });
  new ResizeObserver(draw).observe(canvas);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);
  document.fonts?.ready.then(draw);
}

async function startExplore(form) {
  const list = $('#results');
  const count = $('#count');
  const more = $('#more');
  const active = $('#active-filters');
  const names = ['q', 'batch', 'industry', 'status', 'sort', 'story', 'top', 'saved'];
  const extras = { font: 'Font', tech: 'Tool', cta: 'Button', market: 'Market' };
  const markets = JSON.parse(form.dataset.markets);
  const params = new URLSearchParams(location.search);
  for (const name of names) {
    const field = form.elements[name];
    if (!params.has(name)) continue;
    if (field.type === 'checkbox') field.checked = params.get(name) === '1';
    else field.value = params.get(name);
  }
  const special = Object.fromEntries(Object.keys(extras).filter((k) => params.get(k)).map((k) => [k, params.get(k)]));
  const companies = await loadIndex();
  for (const c of companies) {
    c.key = batchKey(c.batch);
    c.lowerName = c.name.toLowerCase();
    c.tagSet = new Set(c.tags.map((t) => t.toLowerCase()));
    c.text = `${c.name} ${c.one} ${c.tags.join(' ')} ${c.industry} ${c.batch} ${batchShort(c.batch)} ${c.tech.join(' ')} ${c.fonts.join(' ')}`.toLowerCase();
  }
  let results = [];
  let shown = 0;

  function page() {
    const set = saved.read();
    list.append(...results.slice(shown, shown + 60).map((c) => companyRow(c, set)));
    shown = Math.min(results.length, shown + 60);
    more.hidden = shown >= results.length;
  }

  function apply(push = true) {
    const value = (name) => (form.elements[name].type === 'checkbox' ? form.elements[name].checked : form.elements[name].value.trim());
    const phrase = value('q').toLowerCase();
    // Whole words for short queries, so "ai" does not match "email".
    const tests = phrase.split(/\s+/).filter(Boolean).map((w) => new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${w.length < 4 ? '(?![\\p{L}\\p{N}])' : ''}`, 'u'));
    const set = value('saved') ? saved.read() : null;
    const has = (values, wanted) => values.some((v) => v.toLowerCase() === wanted.toLowerCase());
    results = companies.filter((c) =>
      (!value('batch') || c.batch === value('batch')) &&
      (!value('industry') || c.industry === value('industry')) &&
      (!value('status') || c.status === value('status')) &&
      (!value('story') || c.story) &&
      (!value('top') || c.top) &&
      (!set || set.has(c.slug)) &&
      (!special.font || has(c.fonts, special.font)) &&
      (!special.tech || has(c.tech, special.tech)) &&
      (!special.cta || c.cta.toLowerCase().replace(/[!.]+$/, '') === special.cta.toLowerCase().replace(/[!.]+$/, '')) &&
      (!special.market || (markets[special.market] ?? [special.market]).some((t) => c.tagSet.has(t.toLowerCase()))) &&
      tests.every((t) => t.test(c.text)));
    const relevance = (c) => (c.lowerName === phrase ? 4 : phrase && c.lowerName.startsWith(phrase) ? 3 : 0) + (c.tagSet.has(phrase) ? 1 : 0);
    const sorts = {
      '': (a, b) => relevance(b) - relevance(a) || b.key - a.key || a.name.localeCompare(b.name),
      oldest: (a, b) => (a.key || 1e9) - (b.key || 1e9) || a.name.localeCompare(b.name),
      team: (a, b) => b.team - a.team,
      name: (a, b) => a.name.localeCompare(b.name),
    };
    results.sort(sorts[value('sort')]);
    count.textContent = results.length ? `${results.length.toLocaleString('en-US')} ${results.length === 1 ? 'company' : 'companies'}` : value('saved') && !saved.read().size ? 'You have not saved any companies yet.' : 'No companies match. Try fewer filters.';
    list.replaceChildren();
    shown = 0;
    page();

    active.replaceChildren(...Object.entries(special).map(([k, v]) => {
      const chip = node('button', { type: 'button', textContent: `${extras[k]}: ${v} ×` });
      chip.setAttribute('aria-label', `Remove filter ${extras[k]} ${v}`);
      chip.addEventListener('click', () => {
        delete special[k];
        apply();
      });
      return chip;
    }));
    const any = names.some((n) => n !== 'sort' && value(n)) || Object.keys(special).length;
    if (any) {
      const clear = node('button', { type: 'button', textContent: 'Clear all' });
      clear.addEventListener('click', () => {
        form.reset();
        for (const n of names) {
          if (form.elements[n].type === 'checkbox') form.elements[n].checked = false;
          else form.elements[n].value = '';
        }
        for (const k of Object.keys(special)) delete special[k];
        apply();
      });
      active.append(clear);
    }
    if (push) {
      const next = new URLSearchParams(special);
      for (const n of names) if (value(n)) next.set(n, value(n) === true ? '1' : value(n));
      history.replaceState(null, '', `${location.pathname}${next.size ? `?${next}` : ''}`);
    }
  }

  let timer;
  form.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(apply, 120);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    apply();
  });
  more.addEventListener('click', page);
  apply(false);
}

const STOP = new Set('a about an and any app apps are as at be build building business by can company companies create for from get have help helping helps i idea in into is it its let lets like make makes making me my new of on online or our people platform product service so software solution startup that the their them they this through to tool tools up use user users using want way we web website what where which who will with without you your'.split(' '));
const stem = (w) => (w.length > 4 ? w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, '') : w);
const words = (text) => (text.toLowerCase().match(/[a-z0-9][a-z0-9+#]+/g) ?? []).filter((w) => !STOP.has(w)).map(stem);

function rankIdeas(companies, keywords, idea) {
  const query = [...new Set(words(idea))];
  const docs = companies.map((c) => {
    const weights = new Map();
    const add = (text, weight) => words(text).forEach((w) => weights.set(w, Math.max(weights.get(w) ?? 0, weight)));
    add((keywords[c.slug] ?? []).join(' '), 1);
    add(c.tags.join(' '), 1.2);
    add(c.one, 1.6);
    return weights;
  });
  const frequency = Object.fromEntries(query.map((q) => [q, docs.reduce((n, d) => n + d.has(q), 0)]));
  const known = query.filter((q) => frequency[q]);
  const idf = (q) => Math.log(1 + companies.length / frequency[q]);
  const possible = known.reduce((s, q) => s + idf(q) * 1.6, 0);
  return companies
    .map((c, i) => {
      const hit = known.filter((q) => docs[i].has(q));
      const score = hit.reduce((s, q) => s + docs[i].get(q) * idf(q), 0) / (possible || 1);
      return { c, hit, score: score * (1 + 0.15 * (hit.length - 1)) };
    })
    .filter((r) => r.hit.length >= Math.min(2, known.length) && r.score > 0.18)
    .sort((a, b) => b.score - a.score || batchKey(b.c.batch) - batchKey(a.c.batch));
}

async function startLab(form) {
  const field = form.elements.idea;
  const target = $('#lab-results');
  const given = new URLSearchParams(location.hash.slice(1)).get('idea');
  if (given) {
    field.value = given;
    history.replaceState(null, '', location.pathname);
  }

  async function run() {
    const idea = field.value.trim();
    if (words(idea).length < 1) {
      target.replaceChildren(node('section', {}, node('p', { textContent: 'Add a few more specific words, such as who it is for and what it does.' })));
      field.focus();
      return;
    }
    target.replaceChildren(node('section', {}, node('p', { textContent: 'Comparing with every company…' })));
    const [companies, keywords] = await Promise.all([loadIndex(), fetch(`${BASE}/keywords.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))]);
    const ranked = rankIdeas(companies, keywords, idea);
    if (!ranked.length) {
      target.replaceChildren(node('section', {}, node('p', { className: 'verdict', textContent: 'No close match among YC companies.' }), node('p', { textContent: 'That can mean open space, or that the description uses unusual words. Try naming the customer and the task.' })));
      return;
    }
    const near = ranked.slice(0, 30).map((r) => r.c);
    const tally = Object.fromEntries(STATUS.map((s) => [s, near.filter((c) => c.status === s).length]));
    const share = (list, s) => Math.round((list.filter((c) => c.status === s).length / list.length) * 100);
    const newest = Math.max(...companies.map((c) => batchKey(c.batch)));
    const recent = near.filter((c) => batchKey(c.batch) > newest - 20).length;
    const bar = node('div', { className: 'outcome' });
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', STATUS.map((s) => `${tally[s]} ${s.toLowerCase()}`).join(', '));
    const legend = node('ul', { className: 'legend' });
    for (const s of STATUS) {
      if (tally[s]) bar.append(Object.assign(node('i', { className: `s-${s.toLowerCase()}` }), { style: `flex:${tally[s]}` }));
      legend.append(node('li', {}, node('i', { className: `s-${s.toLowerCase()}` }), `${s} ${tally[s]}`));
    }
    const set = saved.read();
    const dead = near.filter((c) => c.status === 'Inactive').slice(0, 5);
    const stories = near.filter((c) => c.story).slice(0, 5);
    const tableOf = (list) => node('ul', { className: 'rows' }, ...list.map((c) => companyRow(c, set)));
    const top = near.slice(0, 3).map((c) => c.name).join(', ');
    const asks = [
      `What would make a customer of ${near[0].name} switch to you?`,
      dead.length ? `Why did ${dead[0].name} close, and what has changed since?` : 'None of the closest matches are marked closed. Which one would be hardest to beat?',
      recent > 8 ? `${recent} of these are from the last two years. What do you know that they do not?` : 'Few of these are recent. Did the market go quiet, or did something new just make this possible?',
      'Which single step could you do by hand for ten customers this week?',
    ];
    const prompt = `I want to build: ${idea}\n\nThe closest YC-funded companies are:\n${near.slice(0, 12).map((c) => `- ${c.name} (${c.batch}, ${c.status}): ${c.one}`).join('\n')}\n\nResearch these companies. For each, explain who pays, how they got their first users, and what went wrong if they closed. Then tell me the strongest reason my idea could fail, the narrowest first version worth building, and three customers I should talk to this week. Cite sources and say when you are unsure.`;
    const copy = node('button', { type: 'button', className: 'button', textContent: 'Copy research prompt' });
    copy.dataset.copy = prompt;
    copy.dataset.label = 'Copy research prompt';
    target.replaceChildren(
      node('section', {},
        node('p', { className: 'verdict', textContent: near.length < 8 ? `Only ${near.length} close ${near.length === 1 ? 'match' : 'matches'}. Start with ${top}.` : `${ranked.length > 200 ? 'A crowded space.' : 'A known space.'} Start with ${top}.` }),
        bar, legend,
        node('p', { className: 'quiet', textContent: `Of the ${near.length} closest, ${share(near, 'Inactive')}% are inactive. Across all YC companies it is ${share(companies, 'Inactive')}%. Matches are based on shared words, so treat this as a starting point.` })),
      node('section', {}, node('h2', { textContent: 'Closest companies' }), tableOf(near.slice(0, 12))),
      ...(dead.length ? [node('section', {}, node('h2', { textContent: 'Learn from the ones that closed' }), tableOf(dead))] : []),
      ...(stories.length ? [node('section', {}, node('h2', { textContent: 'Read how the founders explained it' }), tableOf(stories))] : []),
      node('section', {}, node('h2', { textContent: 'Questions to answer first' }), node('ul', { className: 'asks' }, ...asks.map((a) => node('li', { textContent: a })))),
      node('section', {}, node('h2', { textContent: 'Go deeper with an AI assistant' }), node('p', { textContent: 'Copies your idea and the closest companies as a research brief.' }), copy),
    );
  }

  const guarded = () => run().catch(() => target.replaceChildren(node('section', {}, node('p', { textContent: 'The company data did not load. Check your connection and try again.' }))));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    guarded();
  });
  if (given) guarded();
}

const wall = $('#wall');
if (wall) startWall(wall).catch(() => ($('#wall-count').textContent = 'The chart did not load. Refresh to try again.'));
const filters = $('#filters');
if (filters) startExplore(filters).catch(() => ($('#count').textContent = 'Companies did not load. Refresh to try again.'));
const lab = $('#lab');
if (lab) startLab(lab);
// Browsers never send the part after # to the server, so the idea stays private.
$('#lab-mini')?.addEventListener('submit', (event) => {
  event.preventDefault();
  location.href = `${BASE}/lab#${new URLSearchParams({ idea: $('#idea').value })}`;
});
