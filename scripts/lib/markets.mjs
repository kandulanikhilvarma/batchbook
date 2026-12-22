import { motion } from '../../site/lexicon.js';
import { batchKey } from './companies.mjs';
import { newestBatch, slugify } from './ideas.mjs';

// Tags that mean the same thing are counted together under the first name.
const SAME = {
  'E-commerce': ['E-Commerce', 'Retail Tech'],
  Climate: ['ClimateTech', 'Sustainability'],
  'Drug discovery': ['AI-powered Drug Discovery'],
  Biotech: ['Biotechnology'],
  'Customer Support': ['Customer Service', 'Customer Success', 'Call Center'],
  Education: ['Edtech', 'eLearning', 'AI-Enhanced Learning'],
  LegalTech: ['Legal'],
  'HR Tech': ['Human Resources'],
  Security: ['Cybersecurity'],
  Energy: ['Renewable Energy', 'Solar Power', 'Energy Storage'],
  Social: ['Social Media', 'Social Network'],
  'Crypto / Web3': ['Cryptocurrency', 'DeFi'],
  'Real Estate': ['Proptech', 'Housing'],
  'Food Tech': ['Food & Beverage', 'Food', 'Restaurant Tech'],
  Government: ['GovTech', 'Civic Tech'],
  Telemedicine: ['Telehealth'],
  'Mental Health Tech': ['Mental Health'],
  'Machine Learning': ['ML', 'Deep Learning'],
  'Customer Relationship Management': ['CRM'],
};
const TOO_BROAD = new Set(['B2B', 'B2C', 'SaaS', 'Consumer', 'Enterprise', 'Enterprise Software', 'SMB', 'Operations', 'Subscriptions', 'Consumer Products', 'Big Data', 'APIs']);

const share = (n, of) => (of ? n / of : 0);
const count = (list, status) => list.filter((c) => status.includes(c.status)).length;

export function outcomes(list) {
  return { total: list.length, exited: share(count(list, ['Acquired', 'Public']), list.length), closed: share(count(list, ['Inactive']), list.length) };
}

export function computeMarkets(companies, sites, smallest = 15) {
  const newest = batchKey(newestBatch(companies));
  const isMature = (c) => batchKey(c.batch) && batchKey(c.batch) <= newest - 50;
  const isRecent = (c) => batchKey(c.batch) > newest - 20;
  const isPrior = (c) => batchKey(c.batch) > newest - 40 && !isRecent(c);
  const all = { mature: outcomes(companies.filter(isMature)) };

  const parent = new Map(Object.entries(SAME).flatMap(([name, others]) => [name, ...others].map((tag) => [tag, name])));
  const groups = new Map();
  for (const c of companies) {
    for (const name of new Set(c.tags.filter((t) => !TOO_BROAD.has(t)).map((t) => parent.get(t) ?? t))) {
      groups.set(name, [...(groups.get(name) ?? []), c]);
    }
  }
  // Newer companies carry fewer tags, so growth compares shares of tags given, not shares of companies.
  const given = (test) => [...groups.values()].reduce((n, list) => n + list.filter(test).length, 0);
  const tags = { recent: given(isRecent), prior: given(isPrior) };
  const years = [...new Set(companies.map((c) => Math.floor(batchKey(c.batch) / 10)).filter(Boolean))].sort();
  const markets = [...groups]
    .filter(([, list]) => list.length >= smallest)
    .map(([name, list]) => {
      const recent = list.filter(isRecent).length;
      const prior = list.filter(isPrior).length;
      const growth = share(recent, tags.recent) / share(Math.max(prior, 1), tags.prior);
      const direction = recent + prior < 12 ? 'Too few to say' : growth >= 1.4 ? 'Rising' : growth <= 0.7 ? 'Cooling' : 'Steady';
      const near = new Map();
      for (const c of list) {
        for (const other of new Set(c.tags.filter((t) => !TOO_BROAD.has(t)).map((t) => parent.get(t) ?? t))) {
          if (other !== name) near.set(other, (near.get(other) ?? 0) + 1);
        }
      }
      const motions = new Map();
      for (const c of list) {
        const m = motion(sites[c.slug]?.cta);
        if (m) motions.set(m, (motions.get(m) ?? 0) + 1);
      }
      return {
        name,
        slug: slugify(name),
        tags: [name, ...(SAME[name] ?? [])],
        companies: [...list].sort((a, b) => batchKey(b.batch) - batchKey(a.batch) || a.name.localeCompare(b.name)),
        recent,
        prior,
        growth,
        direction,
        mature: outcomes(list.filter(isMature)),
        byYear: years.map((year) => ({ year, n: list.filter((c) => c.batch.endsWith(String(year))).length })),
        near: [...near].map(([n, k]) => ({ name: n, n: k })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 8),
        motions: [...motions].map(([n, k]) => ({ name: n, n: k })).sort((a, b) => b.n - a.n),
      };
    })
    .sort((a, b) => b.companies.length - a.companies.length || a.name.localeCompare(b.name));
  const byCompany = new Map();
  for (const m of markets) for (const c of m.companies) byCompany.set(c.slug, [...(byCompany.get(c.slug) ?? []), m]);
  return { markets, all, byCompany, bySlug: new Map(markets.map((m) => [m.slug, m])), byName: new Map(markets.map((m) => [m.name, m])) };
}
