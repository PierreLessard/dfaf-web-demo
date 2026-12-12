// Give every local URL the same cache-busting version, derived from the site's
// content, so a deploy never mixes stale and fresh modules. Run before committing:
//   node scripts/stamp-version.mjs
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const stamp = /\?v=[0-9a-z]+/g;
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter(file => file && !file.startsWith('scripts/') && !file.endsWith('.md') && !file.startsWith('.'));
const text = file => /\.(html|js|css)$/.test(file);

const hash = createHash('sha256');
for (const file of files.sort()) {
  const content = readFileSync(file);
  hash.update(file).update(text(file) ? content.toString().replace(stamp, '?v=') : content);
}
const version = hash.digest('hex').slice(0, 10);

let changed = 0;
for (const file of files.filter(text)) {
  const before = readFileSync(file, 'utf8');
  const after = before.replace(stamp, `?v=${version}`);
  if (after !== before) {
    writeFileSync(file, after);
    changed++;
  }
}
console.log(`v=${version} (${changed} files updated)`);
