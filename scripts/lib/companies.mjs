const STOP = new Set(`a about above across after again all also am an and any are as at be because been before being best better between both build building built but by can co com company companies could customers data day do does easy enable every first for from get gives had has have help helping helps her here him his how i if in inc into is it its just less let like make makes making many more most much need new no not now of off on one only or other our out over own people platform product products provide provides real same service services she should so software solution solutions some such team teams than that the their them then there these they this through time to today too tool tools under up us use used users using very via want was way we well were what when where which while who why will with within without work working works world would you your`.split(' '));

export function terms(text) {
  return (text || '')
    .toLowerCase()
    .match(/[a-z][a-z0-9+#-]{1,24}/g)
    ?.map((w) => w.replace(/^-+|-+$/g, ''))
    .filter((w) => w.length > 1 && !STOP.has(w)) ?? [];
}

export function safeUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

const SEASONS = { Winter: 1, Spring: 2, Summer: 3, Fall: 4 };

export function batchKey(batch) {
  const [season, year] = (batch || '').split(' ');
  return Number(year) * 10 + (SEASONS[season] ?? 0) || 0;
}

export function batchShort(batch) {
  const [season, year] = (batch || '').split(' ');
  const letter = { Winter: 'W', Spring: 'X', Summer: 'S', Fall: 'F' }[season];
  return letter ? `${letter}${year.slice(2)}` : batch || 'Unknown';
}

export function normalise(raw) {
  const documentFrequency = new Map();
  const tokens = raw.map((c) => {
    const list = terms(`${c.one_liner} ${c.long_description}`);
    for (const t of new Set(list)) documentFrequency.set(t, (documentFrequency.get(t) ?? 0) + 1);
    return list;
  });
  return raw
    .map((c, i) => {
      const counts = new Map();
      for (const t of tokens[i]) counts.set(t, (counts.get(t) ?? 0) + 1);
      const keywords = [...counts]
        .filter(([t]) => documentFrequency.get(t) > 1)
        .map(([t, n]) => [t, (1 + Math.log(n)) * Math.log(raw.length / documentFrequency.get(t))])
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 14)
        .map(([t]) => t);
      return {
        slug: c.slug,
        name: c.name.trim(),
        former: c.former_names ?? [],
        one: (c.one_liner || '').replace(/\s+/g, ' ').trim(),
        web: safeUrl(c.website),
        batch: c.batch || 'Unspecified',
        status: c.status,
        industry: c.industry || 'Unspecified',
        sub: (c.subindustry || '').split(' -> ').pop(),
        tags: c.tags ?? [],
        loc: c.all_locations || '',
        team: c.team_size || null,
        top: Boolean(c.top_company),
        hiring: Boolean(c.isHiring),
        nonprofit: Boolean(c.nonprofit),
        application: Boolean(c.app_answers || c.question_answers),
        appVideo: Boolean(c.app_video_public),
        demoVideo: Boolean(c.demo_day_video_public),
        kw: keywords,
      };
    })
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

export function assertHealthy(next, previous) {
  if (!Array.isArray(next) || next.length < 5000) throw new Error(`Company list too small: ${next?.length}`);
  if (previous.length && next.length < previous.length * 0.95) {
    throw new Error(`Company list shrank from ${previous.length} to ${next.length}`);
  }
  const broken = next.filter((c) => !/^[a-z0-9][a-z0-9_-]*$/i.test(c.slug) || !c.name || !c.status);
  if (broken.length) throw new Error(`${broken.length} records lack a valid slug, name or status, e.g. ${JSON.stringify(broken[0])}`);
  if (new Set(next.map((c) => c.slug.toLowerCase())).size !== next.length) throw new Error('Duplicate slugs');
}

// Joins a second run into the same week: keeps the first "from" and the last "to".
export function mergeChanges(older = [], newer = []) {
  const bySlug = new Map(older.map((c) => [c.slug, c]));
  for (const c of newer) bySlug.set(c.slug, { ...c, from: bySlug.get(c.slug)?.from ?? c.from });
  return [...bySlug.values()].filter((c) => c.from !== c.to);
}

// Ignores punctuation, spacing and capitals, which change without the message changing.
export function sameWords(a, b) {
  const letters = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return letters(a) === letters(b);
}

export function mergeWeek(older, newer) {
  const union = (key) => [...new Set([...(older[key] ?? []), ...(newer[key] ?? [])])];
  return {
    ...older,
    date: newer.date,
    total: newer.total,
    added: union('added'),
    launches: union('launches'),
    ...Object.fromEntries(['status', 'pitch', 'renamed'].map((k) => [k, mergeChanges(older[k], newer[k])])),
  };
}

export function diffCompanies(previous, next) {
  const before = new Map(previous.map((c) => [c.slug, c]));
  const change = { added: [], status: [], pitch: [], renamed: [] };
  for (const c of next) {
    const old = before.get(c.slug);
    if (!old) {
      change.added.push(c.slug);
      continue;
    }
    if (old.status !== c.status) change.status.push({ slug: c.slug, from: old.status, to: c.status });
    if (old.name !== c.name) change.renamed.push({ slug: c.slug, from: old.name, to: c.name });
    if (old.one && c.one && old.one !== c.one) change.pitch.push({ slug: c.slug, from: old.one, to: c.one });
  }
  return change;
}
