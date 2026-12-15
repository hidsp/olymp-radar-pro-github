import fs from 'node:fs';
import { CATALOG, META } from '../src/data/catalog';
import live from '../public/data/catalog-live.json';

fs.mkdirSync('native/assets', { recursive: true });
fs.writeFileSync('native/assets/catalog.json', JSON.stringify({ meta: META, items: CATALOG }));
fs.writeFileSync('native/assets/catalog-live.json', JSON.stringify(live));
console.log('base', CATALOG.length, 'live', (live as { items: unknown[] }).items.length);
console.log('fields', Object.keys(CATALOG[0]).join(','));
