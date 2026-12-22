// Joins shard files into data/sites.json. Usage: node scripts/merge-scan.mjs shard1.json shard2.json ...
import { mergeChanges, sameWords } from './lib/companies.mjs';
import { readJson, writeJson } from './lib/io.mjs';

const previous = await readJson('data/sites.json', {});
const scanned = Object.assign({}, ...(await Promise.all(process.argv.slice(2).map((f) => readJson(f)))));
const eligible = new Set((await readJson('data/companies.json')).filter((c) => c.web && c.status !== 'Inactive').map((c) => c.slug));
// Start from last week, so a site that failed to load today keeps its last good record.
const merged = Object.fromEntries(Object.entries({ ...previous, ...scanned }).filter(([slug, site]) => site && eligible.has(slug)));
const fresh = Object.values(scanned).filter(Boolean).length;
const [before, after] = [Object.keys(previous).length, Object.keys(merged).length];
if (fresh < eligible.size * 0.6) throw new Error(`Only ${fresh} of ${eligible.size} sites could be read, so this scan was not saved`);

const headlines = [];
for (const [slug, site] of Object.entries(merged)) {
  const old = previous[slug]?.h1;
  if (old && site.h1 && !sameWords(old, site.h1)) headlines.push({ slug, from: old, to: site.h1 });
}
await writeJson('data/sites.json', Object.fromEntries(Object.entries(merged).sort(([a], [b]) => a.localeCompare(b))));

const updates = await readJson('data/updates.json', []);
if (updates.length && before) {
  updates[0].headlines = mergeChanges(updates[0].headlines, headlines);
  await writeJson('data/updates.json', updates);
}
console.log(`read ${fresh} of ${eligible.size}; sites: ${before} -> ${after}, changed headlines: ${headlines.length}`);
