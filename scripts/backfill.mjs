// One-off: rebuilds past weekly changes from the public history of the yc-oss dataset.
// Usage: node scripts/backfill.mjs <sha>:<date> ... (newest first)
import { diffCompanies, normalise } from './lib/companies.mjs';
import { fetchJson, readJson, writeJson } from './lib/io.mjs';

const points = process.argv.slice(2).map((a) => a.split(':'));
const snapshots = await Promise.all(points.map(async ([sha, date]) => ({
  date,
  companies: normalise(await fetchJson(`https://raw.githubusercontent.com/yc-oss/api/${sha}/companies/all.json`, { timeout: 120_000 })),
})));
const launches = await readJson('data/launches.json');
const updates = snapshots.slice(0, -1).map((now, i) => {
  const before = snapshots[i + 1];
  return {
    date: now.date,
    total: now.companies.length,
    ...diffCompanies(before.companies, now.companies),
    launches: Object.keys(launches).filter((s) => launches[s].date > before.date && launches[s].date <= now.date),
  };
});
await writeJson('data/updates.json', updates);
for (const u of updates) console.log(u.date, u.total, `+${u.added.length} status ${u.status.length} pitch ${u.pitch.length} launches ${u.launches.length}`);
