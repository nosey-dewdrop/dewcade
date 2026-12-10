// Export the canonical ucuca rules. Never edit games/ucuca/core by hand.
import { execFileSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { decodeDictionary } from '../games/ucuca/dictionary.mjs';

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
  let generated = input.endsWith('.ts') ? stripTypeScriptTypes(text, { mode: 'strip' }) : text;
  const entry = { source: input, output: name, sourceSha256: hash(text) };
  if (input.startsWith('src/sozluk/')) {
    const canonical = await import('data:text/javascript;base64,' + Buffer.from(generated).toString('base64'));
    const hints = new Set(canonical.IPUCU.split('\n'));
    let previous = '';
    const encoded = canonical.KELIMELER.split('\n').map(word => {
      let prefix = 0;
      while (prefix < previous.length && prefix < word.length && previous[prefix] === word[prefix]) prefix++;
      const line = String.fromCharCode(33 + prefix) + word.slice(prefix) + (hints.has(word) ? '\t' : '');
      previous = word;
      return line;
    }).join('\n');
    const restored = decodeDictionary(encoded);
    if (restored.KELIMELER !== canonical.KELIMELER || restored.IPUCU !== canonical.IPUCU) throw new Error('Dictionary round-trip changed source ordering: ' + input);
    const dataFile = name.replace('.mjs', '.txt');
    entry.data = { output: dataFile, sha256: hash(encoded), bytes: Buffer.byteLength(encoded), gzipBytes: gzipSync(encoded, { level: 9 }).length, originalJsBytes: Buffer.byteLength(generated), originalJsGzipBytes: gzipSync(generated, { level: 9 }).length, wordsSha256: hash(canonical.KELIMELER), hintsSha256: hash(canonical.IPUCU) };
    output(dataFile, encoded);
    generated = `// Generated from ${input} at ${commit}. See manifest and license notices.\nimport { decodeDictionary } from '../dictionary.mjs';\nlet cached;\nexport async function load(fetcher = globalThis.fetch) {\n  if (!cached) cached = (async () => {\n    const response = await fetcher(new URL('./${dataFile}', import.meta.url));\n    if (!response.ok) throw new Error('Dictionary unavailable');\n    return decodeDictionary(await response.text());\n  })();\n  try { return await cached; } catch (error) { cached = null; throw error; }\n}\n`;
  }
  entry.outputSha256 = hash(generated);
  manifest.files.push(entry);
  output(name, generated);
}
output('manifest.json', JSON.stringify(manifest, null, 2) + '\n');
if (failures) process.exitCode = 1;
else console.log('ucuca canonical export verified:', commit);
