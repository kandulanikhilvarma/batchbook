// Scans every homepage in parallel processes, then merges the parts into data/sites.json.
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Four parts of 24 connections. More than that caused widespread timeouts on a home connection.
const parts = Number(process.env.SCAN_PARTS) || 4;
const folder = await mkdtemp(join(tmpdir(), 'batchbook-'));
const run = (args) => new Promise((resolve, reject) => {
  spawn(process.execPath, args, { stdio: 'inherit' }).on('error', reject).on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${args[0]} exited with ${code}`))));
});
const files = [];
async function pass(name) {
  const skip = files.length ? [`--skip=${files.join(',')}`] : [];
  const outputs = Array.from({ length: parts }, (_, i) => join(folder, `${name}-${i + 1}.json`));
  await Promise.all(outputs.map((file, i) => run(['scripts/scan.mjs', `--shard=${i + 1}/${parts}`, `--out=${file}`, ...skip])));
  files.push(...outputs);
}
try {
  if (process.env.SCAN_RESUME) files.push('data/sites.json');
  else await pass('first');
  await pass('retry');
  await run(['scripts/merge-scan.mjs', ...files]);
} finally {
  await rm(folder, { recursive: true, force: true });
}
