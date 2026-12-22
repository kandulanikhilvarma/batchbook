// Refreshes companies, launch posts and YC headlines, then records what changed.
import { assertHealthy, diffCompanies, mergeWeek, normalise } from './lib/companies.mjs';
import { fetchJson, readJson, USER_AGENT, writeJson } from './lib/io.mjs';
import { fetchLaunches, fetchNews, matchLaunches } from './lib/launches.mjs';

const SOURCE = 'https://yc-oss.github.io/api/companies/all.json';

const [raw, hits, news, oldCompanies, oldLaunches, updates] = await Promise.all([
  fetchJson(SOURCE, { timeout: 120_000 }),
  fetchLaunches(),
  fetchNews(USER_AGENT),
  readJson('data/companies.json', []),
  readJson('data/launches.json', {}),
  readJson('data/updates.json', []),
]);

const companies = normalise(raw);
assertHealthy(companies, oldCompanies);
const launches = matchLaunches(hits, companies);

const today = new Date().toISOString().slice(0, 10);
if (oldCompanies.length) {
  const entry = {
    date: today,
    total: companies.length,
    ...diffCompanies(oldCompanies, companies),
    launches: Object.keys(launches).filter((slug) => oldLaunches[slug]?.id !== launches[slug].id && Object.keys(oldLaunches).length),
  };
  const daysSince = (Date.parse(today) - Date.parse(updates[0]?.date ?? 0)) / 86_400_000;
  if (daysSince < 4) updates[0] = mergeWeek(updates[0], entry);
  else updates.unshift(entry);
}

await writeJson('data/companies.json', companies);
await writeJson('data/launches.json', launches);
await writeJson('data/news.json', news);
await writeJson('data/updates.json', updates);
await writeJson('data/meta.json', { updated: today, companies: companies.length, launches: Object.keys(launches).length });
console.log(`${companies.length} companies, ${Object.keys(launches).length} launch posts, ${news.length} headlines`);
