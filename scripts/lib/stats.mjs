import { motion } from '../../site/lexicon.js';
import { batchKey } from './companies.mjs';
import { hsl } from './extract.mjs';

const AI_TAGS = new Set(['AI', 'Artificial Intelligence', 'Generative AI', 'Machine Learning', 'AI Assistant', 'AIOps', 'Conversational AI', 'AI-powered Drug Discovery', 'AI-Enhanced Learning', 'Deep Learning', 'NLP', 'Computer Vision', 'Reinforcement Learning', 'ML']);
const HUES = [['Red', 345, 15], ['Orange', 15, 45], ['Yellow', 45, 70], ['Green', 70, 165], ['Teal', 165, 195], ['Blue', 195, 250], ['Purple', 250, 290], ['Pink', 290, 345]];

export function hueName(hex) {
  const { h } = hsl(hex);
  return HUES.find(([, from, to]) => (from > to ? h >= from || h < to : h >= from && h < to))[0];
}

const rank = (counts, limit) => [...counts].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, limit);
const tally = (values) => {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return counts;
};

// Counts names regardless of capitals, then shows the most common spelling.
function rankNames(values, limit) {
  const groups = new Map();
  for (const v of values) groups.set(v.toLowerCase(), [...(groups.get(v.toLowerCase()) ?? []), v]);
  return [...groups.values()]
    .map((list) => ({ name: rank(tally(list), 1)[0].name, n: list.length }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function computeStats(companies, sites) {
  const batches = [...tally(companies.map((c) => c.batch)).keys()].filter((b) => batchKey(b)).sort((a, b) => batchKey(a) - batchKey(b));
  const years = [...new Set(batches.map((b) => Math.floor(batchKey(b) / 10)))];
  const byYear = years.map((year) => {
    const list = companies.filter((c) => c.batch.endsWith(String(year)));
    const of = (s) => list.filter((c) => c.status === s).length;
    return {
      year,
      total: list.length,
      ai: list.filter((c) => c.tags.some((t) => AI_TAGS.has(t))).length,
      exits: of('Acquired') + of('Public'),
      inactive: of('Inactive'),
    };
  });
  const read = Object.values(sites);
  const withBackground = read.filter((s) => s.bg);
  const motions = read.map((s) => motion(s.cta)).filter(Boolean);
  return {
    motions: rank(tally(motions), 5),
    motionSites: motions.length,
    batches,
    byYear,
    status: Object.fromEntries(tally(companies.map((c) => c.status))),
    industries: rank(tally(companies.map((c) => c.industry)), 9),
    sites: read.length,
    fonts: rankNames(read.flatMap((s) => s.fonts), 14),
    tech: rank(tally(read.flatMap((s) => s.tech)), 16),
    cta: rankNames(read.filter((s) => s.cta).map((s) => s.cta.replace(/[!.]+$/, '')), 14),
    pages: rank(tally(read.flatMap((s) => s.pages)), 7),
    hues: HUES.map(([name]) => ({ name, n: read.filter((s) => s.colors[0] && hueName(s.colors[0]) === name).length })),
    dark: withBackground.filter((s) => hsl(s.bg).l < 0.35).length,
    withBackground: withBackground.length,
  };
}
