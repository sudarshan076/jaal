// node measure.mjs links.txt ...    Counts how many links in each file get a warning. Links are only read as text.
import { readFileSync } from 'node:fs';
import './extension/brands.js';
import './extension/engine.js';
const { check, parseWatch } = globalThis.Jaal, watch = parseWatch(globalThis.JAAL_BRANDS);
for (const file of process.argv.slice(2)) {
  const count = { danger: 0, careful: 0, quiet: 0 }, why = {};
  let n = 0;
  for (const line of new Set(readFileSync(file, 'utf8').split(/\r?\n/))) {
    const r = check(line, { watch }); if (!r) continue;
    n++; count[r.verdict]++;
    if (r.verdict !== 'quiet') for (const f of r.findings) if (f.level !== 'low') why[f.id] = (why[f.id] ?? 0) + 1;
  }
  const share = k => `${(count[k] / n * 100).toFixed(1)}%`;
  console.log(`${file}: ${n} links, danger ${share('danger')}, careful ${share('careful')}, quiet ${share('quiet')}`, why);
}
