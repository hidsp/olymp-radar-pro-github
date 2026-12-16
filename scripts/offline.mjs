import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const worker = readFileSync('scripts/worker.js', 'utf8');
const paths = [
  'index.html',
  ...readdirSync('dist/python').map(f=>'python/'+f),
  'lessons/monopoly.vtt',
  'manifest.webmanifest',
  'favicon.svg',
  'icon-192.png',
  'icon-512.png',
  ...readdirSync('dist/assets')
    .filter((path) => !/^(optional-llm|speech[.]worker|ort-wasm-)/.test(path) && !path.endsWith('.ttf') && !path.endsWith('.woff'))
    .sort()
    .map((f) => 'assets/' + f),
];
const hash = createHash('sha256').update(worker);
for (const path of paths) hash.update(path).update(readFileSync('dist/' + path));
writeFileSync(
  'dist/sw.js',
  'const build=' +
    JSON.stringify(hash.digest('hex').slice(0, 20)) +
    ';\nconst assets=' +
    JSON.stringify(paths.map((p) => '/' + p)) +
    ';\n' +
    worker,
);
