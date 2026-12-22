import { $, BASE, batchShort, companyRow, loadIndex, node, saved } from './app.js';
import { APPROACHES, describe, FIELDS, motion, plausible } from './lexicon.js';

const store = {
  read(key, empty) {
    try {
      const value = JSON.parse(localStorage.getItem(`batchbook:${key}`));
      return value && Array.isArray(value) === Array.isArray(empty) && typeof value === typeof empty ? value : empty;
    } catch {
      return empty;
    }
  },
  write(key, value) {
    try {
      localStorage.setItem(`batchbook:${key}`, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};
const json = (name) => fetch(`${BASE}/${name}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))));
const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hash = () => new URLSearchParams(location.hash.slice(1));
const labLink = (idea) => `${BASE}/lab#${new URLSearchParams({ idea })}`;
const button = (text, onClick, className = 'button') => {
  const b = node('button', { type: 'button', className, textContent: text });
  b.addEventListener('click', onClick);
  return b;
};

// Saved ideas
const paintIdea = (b) => {
  const on = store.read('ideas', []).some((i) => i.id === b.dataset.saveIdea);
  b.setAttribute('aria-pressed', String(on));
  b.textContent = on ? 'Idea saved' : 'Save idea';
};
function ideaButton(id, text) {
  const b = node('button', { type: 'button', className: 'save plain' });
  Object.assign(b.dataset, { saveIdea: id, text });
  paintIdea(b);
  return b;
}
document.querySelectorAll('[data-save-idea]').forEach(paintIdea);
document.addEventListener('click', (event) => {
  const b = event.target.closest('[data-save-idea]');
  if (!b) return;
  const list = store.read('ideas', []);
  const rest = list.filter((i) => i.id !== b.dataset.saveIdea);
  if (rest.length === list.length) rest.unshift({ id: b.dataset.saveIdea, text: b.dataset.text, note: '', at: new Date().toISOString().slice(0, 10) });
  if (store.write('ideas', rest)) paintIdea(b);
  else b.textContent = 'Not saved';
});

// Notes on a company
function noteField(field, onSave) {
  const slug = field.dataset.note;
  field.value = store.read('notes', {})[slug] ?? '';
  let timer;
  const save = () => {
    clearTimeout(timer);
    const notes = store.read('notes', {});
    if (field.value.trim()) notes[slug] = field.value;
    else delete notes[slug];
    onSave?.(store.write('notes', notes));
  };
  field.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(save, 400);
  });
  field.addEventListener('blur', save);
  addEventListener('pagehide', save);
}
const note = $('#note');
if (note) {
  const status = note.parentElement.querySelector('[role=status]');
  noteField(note, (ok) => {
    status.textContent = ok ? 'Saved in this browser only.' : 'Your browser blocked saving. Copy this note somewhere safe.';
  });
}

// Filter buttons above a list
function chipFilter(group, onChange) {
  group.addEventListener('click', (event) => {
    const b = event.target.closest('button');
    if (!b) return;
    for (const other of group.children) other.setAttribute('aria-pressed', String(other === b));
    onChange(b.dataset.value);
  });
}
for (const [chips, list] of [['#chance-kinds', '#chances'], ['#origin-kinds', '#origins']]) {
  if (!$(chips)) continue;
  chipFilter($(chips), (value) => {
    for (const item of $(list).children) item.hidden = Boolean(value) && item.dataset.kind !== value;
  });
}

// Idea briefs
function startIdeas(briefs) {
  const wanted = { route: '', fit: '' };
  const show = () => {
    let n = 0;
    for (const b of briefs.children) {
      b.hidden = (wanted.route && b.dataset.route !== wanted.route) || (wanted.fit && !b.dataset.fit.split('|').includes(wanted.fit));
      n += !b.hidden;
    }
    $('#route-note').textContent = !wanted.route && !wanted.fit ? '' : n ? `${n} ${n === 1 ? 'idea' : 'ideas'}` : 'No idea matches both. Try another pair.';
  };
  chipFilter($('#idea-routes'), (v) => {
    wanted.route = v;
    show();
  });
  chipFilter($('#idea-fits'), (v) => {
    wanted.fit = v;
    show();
  });
  const open = (brief) => {
    brief.open = true;
    brief.scrollIntoView({ block: 'start' });
    brief.querySelector('summary').focus({ preventScroll: true });
  };
  const fromHash = () => {
    const brief = briefs.children.namedItem(location.hash.slice(1));
    if (brief) open(brief);
  };
  addEventListener('hashchange', fromHash);
  fromHash();
  let last;
  $('#surprise').addEventListener('click', () => {
    const shown = [...briefs.children].filter((b) => !b.hidden && b !== last);
    if (!shown.length) return;
    if (last) last.open = false;
    last = shown[Math.floor(Math.random() * shown.length)];
    open(last);
  });
}

// Map of approaches and fields
async function startGaps(grid) {
  const detail = $('#gap-detail');
  let run = 0;
  async function show(cell, move) {
    const own = ++run;
    grid.querySelector('[aria-current]')?.removeAttribute('aria-current');
    cell.setAttribute('aria-current', 'true');
    const [companies, map] = await Promise.all([loadIndex(), json('gaps.json')]);
    if (own !== run) return;
    const [x, y] = [Number(cell.dataset.x), Number(cell.dataset.y)];
    const [approach, field] = [map.approaches[x], map.fields[y]];
    const [slugs, expected] = map.cells[y][x];
    const bySlug = new Map(companies.map((c) => [c.slug, c]));
    const set = saved.read();
    const elsewhere = map.cells.map((r, i) => [map.fields[i], r[x][0].length]).filter(([, n], i) => n && i !== y).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const idea = `${approach} for ${field.toLowerCase()}`;
    const title = node('h2', { textContent: idea, tabIndex: -1 });
    detail.replaceChildren(
      title,
      node('p', { textContent: `${slugs.length ? `${slugs.length} ${slugs.length === 1 ? 'company' : 'companies'} found` : 'No company found'}. If the two were unrelated, you would expect about ${expected < 1 ? 'one or none' : Math.round(expected)}.${elsewhere.length ? ` This approach is most common for ${elsewhere.map(([f, n]) => `${f.toLowerCase()} (${n})`).join(', ')}.` : ''}` }),
      ...(plausible(approach, field) ? [] : [node('p', { className: 'quiet', textContent: 'This pairing may be rare because it makes little sense.' })]),
      ...(slugs.length ? [node('ul', { className: 'rows' }, ...slugs.slice(0, 12).map((s) => companyRow(bySlug.get(s), set)))] : []),
      ...(slugs.length > 12 ? [node('p', { className: 'quiet', textContent: `And ${slugs.length - 12} more.` })] : []),
      node('p', { className: 'links' }, node('a', { className: 'button', href: labLink(idea), textContent: 'Test this pairing' }), ideaButton(`gap:${cell.id}`, idea)),
    );
    if (move) {
      detail.scrollIntoView({ block: 'start' });
      title.focus({ preventScroll: true });
    }
  }
  const failed = () => detail.replaceChildren(node('p', { textContent: 'The map data did not load. Check your connection and choose the square again.' }));
  grid.addEventListener('click', (event) => {
    const cell = event.target.closest('button');
    if (!cell) return;
    history.replaceState(null, '', `#${cell.id}`);
    show(cell, true).catch(failed);
  });
  const fromHash = () => {
    const cell = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (cell && grid.contains(cell)) show(cell, true).catch(failed);
  };
  addEventListener('hashchange', fromHash);
  fromHash();
}

function startMarkets(table) {
  const body = table.tBodies[0];
  const rows = [...body.rows];
  $('#market-filter').addEventListener('input', (event) => {
    const q = event.target.value.trim().toLowerCase();
    for (const r of rows) r.hidden = !r.dataset.name.includes(q);
  });
  $('#market-sort').addEventListener('change', (event) => {
    const by = event.target.value;
    body.append(...rows.sort((a, b) => (by === 'name' ? a.dataset.name.localeCompare(b.dataset.name) : b.dataset[by] - a.dataset[by])));
  });
}

// Idea lab: three ways in
function startModes(modes) {
  const panels = [...document.querySelectorAll('[data-panel]')];
  const show = (mode) => {
    for (const p of panels) p.hidden = p.dataset.panel !== mode;
    for (const b of modes.children) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    if (mode === 'spark' && !$('#spark').childElementCount) spark().catch(sparkFailed);
  };
  modes.addEventListener('click', (event) => {
    const b = event.target.closest('button');
    if (b) show(b.dataset.mode);
  });

  const useIdea = (text) => {
    show('idea');
    const field = $('#idea');
    field.value = text;
    field.focus();
    field.scrollIntoView({ block: 'center' });
  };

  let play;
  let previous = '';
  const sparkFailed = () => $('#spark').replaceChildren(node('p', { textContent: 'Ideas did not load. Check your connection and try again.' }), button('Try again', () => spark().catch(sparkFailed)));
  async function spark() {
    play ??= await Promise.all([json('play.json'), json('gaps.json')]);
    const [{ ideas, chances }, map] = play;
    const any = (list) => list[Math.floor(Math.random() * list.length)];
    const gaps = map.fields.flatMap((field, y) => map.approaches.map((approach, x) => ({ field, approach, x, slugs: map.cells[y][x][0], expected: map.cells[y][x][1] })))
      .filter((g) => plausible(g.approach, g.field) && g.expected >= 1.5 && g.slugs.length / g.expected < 0.5);
    const makers = [
      () => {
        const i = any(ideas);
        return { id: `brief:${i.id}`, kind: 'From an idea brief', title: i.title, lines: [i.problem, `First version: ${i.first}`, `Test this week: ${i.test}`], idea: i.text, more: [`${BASE}/ideas#${i.id}`, 'Read the full brief'] };
      },
      () => {
        const c = any(chances);
        return { id: `chance:${c.slug}`, kind: 'From a company that closed', title: `${c.name}, tried again`, lines: [`What it did: ${c.one}`, `Working on something close now: ${c.later.join(', ')}.`, 'Ask what stopped it, and whether that is still true.'], idea: c.one, more: [`${BASE}/lab#company=${c.slug}`, 'Work backwards from it'] };
      },
      () => {
        const g = any(gaps);
        const idea = `${g.approach} for ${g.field.toLowerCase()}`;
        return { id: `gap:${slugify(g.approach)}~${slugify(g.field)}`, kind: 'From an open gap', title: idea, lines: [g.slugs.length ? `Only ${g.slugs.length} found among YC companies.` : 'No YC company found doing this.', 'Name one person in that field. What do they do by hand every week that this could take over?'], idea, more: [`${BASE}/gaps#${slugify(g.approach)}~${slugify(g.field)}`, 'See it on the map'] };
      },
    ];
    let pick = any(makers)();
    for (let i = 0; i < 5 && pick.id === previous; i++) pick = any(makers)();
    previous = pick.id;
    $('#spark').replaceChildren(node('section', { className: 'spark' },
      node('p', { className: 'quiet', textContent: pick.kind }),
      node('h2', { textContent: pick.title }),
      ...pick.lines.map((l) => node('p', { textContent: l })),
      node('p', { className: 'links' }, button('Another', () => spark().catch(sparkFailed)), button('Test it', () => {
        useIdea(pick.idea);
        $('#lab').requestSubmit();
      }, 'save plain'), ideaButton(pick.id, pick.idea), node('a', { href: pick.more[0], textContent: pick.more[1] })),
    ));
  }

  const field = $('#back-company');
  const options = $('#back-options');
  const results = $('#back-results');
  const failed = () => results.replaceChildren(node('p', { textContent: 'The company did not load. Check your connection and try again.' }));

  async function suggest() {
    const q = field.value.trim().toLowerCase();
    if (!q) return options.replaceChildren();
    const companies = await loadIndex();
    if (q !== field.value.trim().toLowerCase()) return undefined;
    const rank = (c) => {
      const name = c.name.toLowerCase();
      return name === q ? 3 : name.startsWith(q) ? 2 : name.includes(q) ? 1 : 0;
    };
    const found = companies.map((c) => [rank(c), c]).filter(([r]) => r).sort((a, b) => b[0] - a[0] || b[1].top - a[1].top || b[1].team - a[1].team).slice(0, 6);
    if (!found.length) return options.replaceChildren(node('li', { className: 'quiet', textContent: 'No company with that name.' }));
    return options.replaceChildren(...found.map(([, c]) => {
      const pick = button('', () => choose(c.slug), 'option');
      pick.append(node('b', { textContent: c.name }), node('span', { textContent: `${c.one || 'No description published'} (${batchShort(c.batch)}, ${c.status.toLowerCase()})` }));
      return node('li', {}, pick);
    }));
  }

  function choose(slug) {
    history.replaceState(null, '', `#company=${encodeURIComponent(slug)}`);
    options.replaceChildren();
    return backwards(slug).catch(failed);
  }

  let run = 0;
  async function backwards(slug) {
    const own = ++run;
    results.replaceChildren(node('p', { textContent: 'Reading the company…' }));
    const [companies, keywords, map, page] = await Promise.all([
      loadIndex(), json('keywords.json'), json('gaps.json'),
      fetch(`${BASE}/c/${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`)))),
    ]);
    if (own !== run) return;
    const c = companies.find((x) => x.slug === slug);
    if (!c) throw new Error('Unknown company');
    field.value = c.name;
    const parsed = new DOMParser().parseFromString(page, 'text/html');
    const features = [...parsed.querySelectorAll('.points li')].map((li) => li.textContent);
    const lineage = parsed.querySelector('#lineage');
    const text = describe(c, keywords[slug] ?? []);
    const a = APPROACHES.findIndex((x) => x.test.test(text));
    const own_fields = FIELDS.filter((f) => f.test.test(text)).map((f) => f.name);
    const open = a < 0 ? [] : map.fields.map((f, i) => ({ f, n: map.cells[i][a][0].length, expected: map.cells[i][a][1] }))
      .filter((x) => !own_fields.includes(x.f) && plausible(APPROACHES[a].name, x.f) && x.expected >= 1.5).sort((x, y) => x.n / x.expected - y.n / y.expected).slice(0, 3);
    const year = c.batch.split(' ')[1];
    const how = motion(c.cta);
    const pitch = c.one.replace(/[.…]$/, '') || c.name;
    const small = features.find((f) => f.split(' ').length <= 6) ?? features[0];
    const newest = Math.max(...companies.map((x) => Number(x.batch.split(' ')[1]) || 0));
    const turns = [
      ['Stand on the other side', `Who receives, pays for or puts up with what ${c.name} does? Help them.`, `For the people on the receiving end of this: ${pitch}`],
      open.length
        ? ['Move it to a new field', `${APPROACHES[a].name} are rare for ${open.map((o) => `${o.f.toLowerCase()} (${o.n})`).join(', ')}.`.replace(/^(Marketplace|API|Open source|Compliance|Community|Computer vision|Coaching and simulation|Payments and credit|Analytics) are/, '$1 is'), `${pitch}, but for ${open[0].f.toLowerCase()}`]
        : ['Move it to a new field', 'Keep the product shape and change who it is for. Pick a field you know from the inside.', `${pitch}, but for a field I know well: `],
      ['Do one piece of it', small ? `Its homepage lists “${small}”. Who needs only that?` : 'Pick the one part people would miss most. Who needs only that?', small ? `Only this part, done better for a small team: ${small}` : `One small part of this: ${pitch}`],
      ['Change how people buy it', how === 'Talk to sales first' ? 'It sends buyers to a sales call. What version could someone start alone, today, with a card?' : how === 'Start on your own' ? 'It lets people start alone. Which larger customer would pay for setup, security and support?' : 'Would it work if it were free and paid for by someone else, or paid only when it delivers?', how === 'Talk to sales first' ? `A self-serve version for small teams: ${pitch}` : `A done-for-you version for large companies: ${pitch}`],
      c.status === 'Inactive'
        ? ['Ask what changed', `It was funded in ${year || 'an earlier batch'} and is closed. List three things that are cheaper, legal or normal now and were not then.`, `${pitch}, rebuilt with what is possible now`]
        : year && newest - year >= 6
          ? ['Start it again today', `It began in ${year}. If you started now, what would you leave out, and what could you build in a week?`, `${pitch}, rebuilt with what is possible now`]
          : ['Look one step ahead', `Suppose ${c.name} succeeds. What new problem do its customers have next?`, `For companies that already use this: ${pitch}`],
      ['Plan the failure', `Write down five things that would guarantee ${c.name} fails. Each one, reversed, is something you must get right.`, null],
    ];
    const set = saved.read();
    results.replaceChildren(
      node('section', {}, node('ul', { className: 'rows' }, companyRow(c, set))),
      node('section', {}, node('h2', { textContent: `Six ways to turn ${c.name} around` }), node('ol', { className: 'turns' }, ...turns.map(([title, line, idea]) => node('li', {}, node('div', {}, node('h3', { textContent: title }), node('p', { textContent: line })), ...(idea ? [button('Use this', () => useIdea(idea), 'save plain')] : []))))),
      ...(lineage ? [document.importNode(lineage, true)] : []),
      node('p', { className: 'more' }, node('a', { href: `${BASE}/c/${c.slug}`, textContent: `Everything about ${c.name}` })),
    );
  }

  let timer;
  field.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => suggest().catch(failed), 150);
  });
  $('#back').addEventListener('submit', (event) => {
    event.preventDefault();
    clearTimeout(timer);
    suggest().then(() => options.querySelector('button')?.click()).catch(failed);
  });

  const fromHash = () => {
    const h = hash();
    if (h.get('company')) {
      show('back');
      choose(h.get('company'));
    } else if (h.has('mode') && panels.some((p) => p.dataset.panel === h.get('mode'))) {
      show(h.get('mode'));
    }
  };
  addEventListener('hashchange', fromHash);
  fromHash();
}

// Home page picks
async function startToday(box) {
  const play = await json('play.json');
  let turn = Math.floor(Date.now() / 86_400_000);
  const draw = () => {
    const [idea, chance, quote] = [play.ideas, play.chances, play.quotes].map((list) => list[turn % list.length]);
    const items = [
      ['An idea to test', idea.title, idea.problem, `ideas#${idea.id}`, 'Read the brief'],
      ['A second chance', `${chance.name} closed. What changed?`, `${chance.one.replace(/[.…]?$/, (end) => end || '.')} ${chance.later.join(' and ')} ${chance.later.length > 1 ? 'are' : 'is'} now working on something close.`, `lab#company=${chance.slug}`, 'Work backwards from it'],
      ['A founder’s reason', quote.name, `“${quote.why}”`, `c/${quote.slug}`, `See ${quote.name}`],
    ];
    box.replaceChildren(...items.map(([label, title, text, href, action]) => node('article', {}, node('h3', { textContent: label }), node('p', { className: 'today-title', textContent: title }), node('p', { textContent: text }), node('p', {}, node('a', { href: `${BASE}/${href}`, textContent: action })))));
  };
  draw();
  $('#today-more').addEventListener('click', () => {
    turn += 1;
    draw();
  });
}

// Notebook
function startNotebook() {
  const status = $('#notebook-status');
  // Ideas work at once. Companies wait for the full list.
  let changes = {};
  let bySlug = new Map();
  const ready = Promise.all([loadIndex(), json('changes.json').catch(() => ({}))]).then(([companies, recent]) => {
    changes = recent;
    bySlug = new Map(companies.map((c) => [c.slug, c]));
    drawCompanies();
  });
  ready.catch(() => ($('#my-companies').textContent = 'Companies did not load. Refresh to try again. Your notes are safe.'));
  const kinds = { status: 'Status', pitch: 'Pitch', renamed: 'Name', headlines: 'Homepage headline' };

  function drawIdeas() {
    const list = store.read('ideas', []);
    const box = $('#my-ideas');
    if (!list.length) {
      box.replaceChildren(node('p', { className: 'quiet' }, 'Nothing here yet. Write one above, or save one from the ', node('a', { href: `${BASE}/ideas`, textContent: 'idea briefs' }), '.'));
      return;
    }
    box.replaceChildren(node('ul', { className: 'entries' }, ...list.map((idea) => {
      const field = node('textarea', { rows: 2, value: idea.note ?? '', placeholder: 'What did you learn when you asked someone?' });
      field.setAttribute('aria-label', `Notes on: ${idea.text.slice(0, 60)}`);
      field.addEventListener('change', () => {
        store.write('ideas', store.read('ideas', []).map((i) => (i.id === idea.id ? { ...i, note: field.value } : i)));
      });
      return node('li', {}, node('p', { textContent: idea.text }), field, node('p', { className: 'links' }, node('a', { href: labLink(idea.text), textContent: 'Test in the Idea lab' }), node('span', { className: 'quiet', textContent: idea.at ?? '' }), button('Delete', (event) => {
        // A second press confirms, because deleted ideas cannot be brought back.
        if (event.target.dataset.sure) {
          store.write('ideas', store.read('ideas', []).filter((i) => i.id !== idea.id));
          drawIdeas();
        } else {
          event.target.dataset.sure = '1';
          event.target.textContent = 'Delete for good?';
        }
      }, 'save plain')));
    })));
  }

  const listed = () => {
    const slugs = new Set([...saved.read(), ...Object.keys(store.read('notes', {}))]);
    return [...slugs].map((s) => bySlug.get(s)).filter(Boolean);
  };

  function drawCompanies() {
    const list = listed();
    const set = saved.read();
    const box = $('#my-companies');
    $('#compare').hidden = list.length < 2;
    if (!list.length) {
      box.replaceChildren(node('p', { className: 'quiet' }, 'Nothing saved yet. ', node('a', { href: `${BASE}/explore`, textContent: 'Explore companies' }), ' and press Save on the ones you want to study.'));
      return;
    }
    box.replaceChildren(node('ul', { className: 'entries' }, ...list.map((c) => {
      const field = node('textarea', { rows: 2, placeholder: 'What would you borrow?' });
      field.dataset.note = c.slug;
      field.setAttribute('aria-label', `Notes on ${c.name}`);
      noteField(field);
      const change = changes[c.slug]?.[0];
      return node('li', {}, node('ul', { className: 'rows' }, companyRow(c, set)),
        ...(change ? [node('p', { className: 'changed' }, `${kinds[change[1]]} changed, ${change[0]}: `, node('del', { textContent: change[2] }), ' ', node('ins', { textContent: change[3] }))] : []), field);
    })));
    const lines = [
      ['Pitch', (c) => c.one], ['Batch', (c) => c.batch], ['Status', (c) => c.status], ['Industry', (c) => c.industry], ['Team', (c) => c.team || 'Not listed'],
      ['How you start', (c) => (motion(c.cta) ? `${motion(c.cta)}: “${c.cta}”` : 'Not read')], ['Tags', (c) => c.tags.join(', ') || 'None'], ['Fonts', (c) => c.fonts.join(', ') || 'Not read'], ['Website tools', (c) => c.tech.join(', ') || 'Not read'],
    ];
    const head = (text, scope) => {
      const th = node('th', { textContent: text });
      th.scope = scope;
      return th;
    };
    $('#compare-table').replaceChildren(node('table', { className: 'compare' },
      node('thead', {}, node('tr', {}, head('', 'col'), ...list.map((c) => head(c.name, 'col')))),
      node('tbody', {}, ...lines.map(([label, read]) => node('tr', {}, head(label, 'row'), ...list.map((c) => node('td', { textContent: String(read(c)) })))))));
  }

  $('#idea-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const field = $('#new-idea');
    if (!field.value.trim()) return field.focus();
    const ok = store.write('ideas', [{ id: `own:${Date.now()}`, text: field.value.trim(), note: '', at: new Date().toISOString().slice(0, 10) }, ...store.read('ideas', [])]);
    if (!ok) {
      status.textContent = 'Your browser blocked saving.';
      return undefined;
    }
    field.value = '';
    return drawIdeas();
  });

  const download = (name, type, body) => {
    const url = URL.createObjectURL(new Blob([body], { type }));
    node('a', { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const today = () => new Date().toISOString().slice(0, 10);
  $('#export-md').addEventListener('click', async () => {
    try {
      await ready;
    } catch {
      status.textContent = 'Companies did not load, so the file would be incomplete. Refresh and try again.';
      return;
    }
    const notes = store.read('notes', {});
    const ideas = store.read('ideas', []).map((i) => `- ${i.text}${i.note ? `\n  - ${i.note.replace(/\n/g, '\n    ')}` : ''}`);
    const rows = listed().map((c) => `### ${c.name} (${c.batch}, ${c.status})\n\n${c.one}\n${notes[c.slug] ? `\n${notes[c.slug]}\n` : ''}\n${location.origin}${BASE}/c/${c.slug}\n`);
    download(`batchbook-${today()}.md`, 'text/markdown', `# My Batchbook notes\n\n## Ideas\n\n${ideas.join('\n') || 'None yet.'}\n\n## Companies\n\n${rows.join('\n') || 'None yet.\n'}`);
    status.textContent = 'Downloaded.';
  });
  $('#export-json').addEventListener('click', () => {
    download(`batchbook-backup-${today()}.json`, 'application/json', JSON.stringify({ saved: [...saved.read()], notes: store.read('notes', {}), ideas: store.read('ideas', []) }, null, 2));
    status.textContent = 'Backup downloaded.';
  });
  $('#import-json').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.saved) || !Array.isArray(data.ideas) || typeof data.notes !== 'object' || !data.notes) throw new Error('not a backup');
      const ideas = data.ideas.filter((i) => typeof i?.id === 'string' && typeof i?.text === 'string');
      const have = new Set(store.read('ideas', []).map((i) => i.id));
      const notes = Object.fromEntries(Object.entries(data.notes).filter(([, v]) => typeof v === 'string'));
      // Restoring adds to what is here. Notes already in this browser win.
      const ok = store.write('saved', [...new Set([...saved.read(), ...data.saved.filter((s) => typeof s === 'string')])])
        && store.write('ideas', [...store.read('ideas', []), ...ideas.filter((i) => !have.has(i.id))])
        && store.write('notes', { ...notes, ...store.read('notes', {}) });
      status.textContent = ok ? 'Backup restored and added to your notebook.' : 'Your browser blocked saving.';
      drawIdeas();
      if (bySlug.size) drawCompanies();
    } catch {
      status.textContent = 'That file is not a Batchbook backup.';
    }
    event.target.value = '';
  });
  drawIdeas();
}

if ($('#briefs')) startIdeas($('#briefs'));
if ($('#grid')) startGaps($('#grid'));
if ($('#markets')) startMarkets($('#markets'));
if ($('#lab-modes')) startModes($('#lab-modes'));
// The page already shows a set of picks, so a failed load needs no message.
if ($('#today')) startToday($('#today')).catch(() => $('#today-more').remove());
if ($('#my-ideas')) startNotebook();
