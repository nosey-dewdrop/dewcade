// Export the canonical ucuca rules. Never edit games/ucuca/core by hand.
import { execFileSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = process.env.UCUCA_SOURCE || path.resolve(root, '../kelimezinciri');
const revision = '95a10342a83a02d8166b1c1ee604fe959459408b';
const commit = execFileSync('git', ['rev-parse', revision + '^{commit}'], { cwd: source, encoding: 'utf8' }).trim();
const files = {
  'src/oyun/kural.ts': 'kural.mjs',
  'src/oyun/ipucu.ts': 'ipucu.mjs',
  'src/sozluk/tr.ts': 'tr.mjs',
  'src/sozluk/en.ts': 'en.mjs',
  'scripts/kaynak/scowl/Copyright': 'SCOWL-Copyright.txt',
};
const hash = (text) => createHash('sha256').update(text).digest('hex');
const manifest = { repository: 'nosey-dewdrop/kelimezinciri', commit, files: [] };
let failures = 0;
function output(name, content) {
  const target = path.join(root, 'games/ucuca/core', name);
  if (process.argv.includes('--check')) {
    try { if (readFileSync(target, 'utf8') !== content) throw new Error('differs'); }
    catch { console.error('Stale export:', name); failures++; }
  } else {
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}
for (const [input, name] of Object.entries(files)) {
  const text = execFileSync('git', ['show', commit + ':' + input], { cwd: source, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  const generated = input.endsWith('.ts') ? stripTypeScriptTypes(text, { mode: 'strip' }) : text;
  manifest.files.push({ source: input, output: name, sourceSha256: hash(text), outputSha256: hash(generated) });
  output(name, generated);
}
output('manifest.json', JSON.stringify(manifest, null, 2) + '\n');
if (failures) process.exitCode = 1;
else console.log('ucuca canonical export verified:', commit);
