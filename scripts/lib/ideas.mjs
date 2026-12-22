import { APPROACHES, describe, FIELDS, plausible } from '../../site/lexicon.js';
import { batchKey } from './companies.mjs';

export const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function crossings(companies) {
  const text = companies.map((c) => describe(c, c.kw));
  const matching = (group) => group.map(({ name, test }) => ({ name, set: new Set(companies.filter((_, i) => test.test(text[i])).map((c) => c.slug)) }));
  const approaches = matching(APPROACHES);
  const fields = matching(FIELDS);
  const cells = fields.map((f) => approaches.map((a) => {
    const slugs = companies.filter((c) => f.set.has(c.slug) && a.set.has(c.slug)).sort((x, y) => batchKey(y.batch) - batchKey(x.batch)).map((c) => c.slug);
    return { slugs, expected: (f.set.size * a.set.size) / companies.length };
  }));
  return { approaches, fields, cells };
}

// Fields where an approach shows up least, given how common both are.
export function openFields(grid, approach, not = [], limit = 3) {
  const a = grid.approaches.findIndex((x) => x.name === approach);
  return grid.fields
    .map((f, i) => ({ name: f.name, total: f.set.size, ...grid.cells[i][a] }))
    .filter((f) => plausible(approach, f.name) && !not.includes(f.name) && f.expected >= 1.5 && f.slugs.length / f.expected < 0.7)
    .sort((x, y) => x.slugs.length / x.expected - y.slugs.length / y.expected || y.total - x.total)
    .slice(0, limit);
}

export function newestBatch(companies) {
  const counts = new Map();
  for (const c of companies) counts.set(c.batch, (counts.get(c.batch) ?? 0) + 1);
  return [...counts].filter(([b, n]) => n >= 20 && batchKey(b)).map(([b]) => b).sort((a, b) => batchKey(b) - batchKey(a))[0];
}

// Splits the closest companies into those that came first and those that followed.
export function lineage(company, similar, limit = 4) {
  const own = batchKey(company.batch);
  const close = similar.filter((x) => batchKey(x.company.batch) && x.score >= (similar[0]?.score ?? 0) * 0.45);
  const pick = (test) => close.filter((x) => test(batchKey(x.company.batch) - own)).slice(0, limit).map((x) => x.company);
  return own
    ? { before: pick((d) => d <= -10), during: pick((d) => Math.abs(d) < 10), after: pick((d) => d >= 10) }
    : { before: [], during: similar.slice(0, limit * 2).map((x) => x.company), after: [] };
}

const BROAD = new Set(['AI', 'B2B', 'SaaS', 'Consumer', 'Machine Learning', 'Generative AI', 'Artificial Intelligence', 'Enterprise', 'Enterprise Software', 'Marketplace', 'API', 'Analytics', 'Automation', 'Productivity', 'Hardware', 'Hard Tech', 'Open Source', 'AI Assistant', 'Workflow Automation', 'SMB', 'AIOps', 'Infrastructure', 'Subscriptions', 'Operations']);
const sameMarket = (a, b) => (a.sub === b.sub && !['B2B', 'Consumer', 'Unspecified'].includes(a.sub)) || a.tags.some((t) => !BROAD.has(t) && b.tags.includes(t));

// Closed companies whose closest matches include several active companies from recent batches.
export function secondChances(companies, similar, limit = 90) {
  const newest = batchKey(newestBatch(companies));
  return companies
    .filter((c) => c.status === 'Inactive' && c.one && batchKey(c.batch) && batchKey(c.batch) <= newest - 40)
    .map((c) => {
      const later = similar.get(c.slug).filter((x) => x.company.status === 'Active' && batchKey(x.company.batch) > newest - 25 && sameMarket(c, x.company));
      return { company: c, later: later.slice(0, 3).map((x) => x.company), score: later.slice(0, 3).reduce((s, x) => s + x.score, 0) };
    })
    .filter((x) => x.later.length >= 2)
    .sort((a, b) => b.score - a.score || a.company.slug.localeCompare(b.company.slug))
    .slice(0, limit);
}

const ORIGINS = [
  ['Changed direction', 'They began with something else and followed what worked.', /\b(pivot\w*|initially|originally|(first|previous|another|other) (version|idea|product|startup)|turned out)\b/i],
  ['Listened to customers', 'People they spoke to described the same problem.', /\b((customers?|users?|clients?|people) (kept|asked|told|wanted|started)|(talked|talking|spoke|speaking|interview\w*) (to|with)|kept (asking|hearing)|interviews)\b/i],
  ['Family or personal life', 'Something happened to them or someone close.', /\b(my (mom|mother|dad|father|wife|husband|parents?|son|daughter|brother|sister|grand\w+|friends?|family)|our (own )?(parents|friends|famil\w+|kids|children)|diagnosed|growing up)\b/i],
  ['Found it at work', 'The problem was part of a job they already had.', /\b(at (my|our) (last|old|previous)|(previous|prior|last|old) (jobs?|compan\w+|roles?|work)|while working|when (we|i) (worked|were working|was working)|(we|i) (worked|were working|was working) (at|on|as|in)|working at|as (an? )?(engineers?|developers?|doctors?|nurses?|lawyers?|analysts?|consultants?|product managers?))\b/i],
  ['Built it for themselves', 'They needed it, could not find it, and made it.', /\b(for ourselves|for myself|we needed|i needed|our own (problem|need|use|experience|frustration)|(we|i) (couldn't|could not|couldn’t) find|(we|i) wish|wished|we had this problem|had (this|the same) problem|frustrated)\b/i],
  ['Came out of research', 'It grew from a lab, a degree or a paper.', /\b(ph\.?ds?|lab|thesis|professor|postdoc|stanford|mit|berkeley|caltech|princeton|researchers?|robotics research)\b/i],
];
export const ORIGIN_GROUPS = ORIGINS.map(([name, about]) => ({ name, about }));
export const origin = (why) => (why ? ORIGINS.find(([, , test]) => test.test(why))?.[0] ?? null : null);

export function launchPitch(title) {
  return title?.match(/^Launch HN:?.*?(?:\)|\s)\s*[–—:-]\s*(.{8,})$/i)?.[1]?.trim() ?? null;
}
