import { access, cp, mkdir, rm, writeFile } from 'node:fs/promises';

import { BT } from '../js/data/constants.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = process.argv.includes('--site');
const webDir = path.join(root, site ? 'dist' : 'www');

const entries = [
    // Превью и сплэши нужны на сайте. В APK кладём только ресурсы интерфейса.
    ...(site ? ['assets'] : ['assets/img', 'assets/fonts']),
    'css',
    'favicon.ico',
    '404.html',
    'excel',
    'index.html',
    'js',
    'manifest.json',
    'qr',
    'robots.txt',
    'sitemap.xml',
    'sw.js',
    // Статические страницы, собранные scripts/build-pages.mjs
    'kak-rasschitat-ochki-fina',
    'perevod-vremeni',
    'bazovye-vremena',
    'ochki-i-razryady',
    'tablica-ochkov'
];

// Проверяем весь список до замены предыдущей сборки.
const missing = [];
for (const entry of entries) {
    try {
        await access(path.join(root, entry));
    } catch {
        missing.push(entry);
    }
}

if (missing.length) {
    console.error(`Missing sources, build aborted (${webDir} left untouched):\n${missing.map(e => `  ${e}`).join('\n')}`);
    process.exit(1);
}

await rm(webDir, { recursive: true, force: true });
await mkdir(webDir, { recursive: true });

for (const entry of entries) {
    const destination = path.join(webDir, entry);
    await mkdir(path.dirname(destination), { recursive: true });
    await cp(path.join(root, entry), destination, { recursive: true });
}

if (!site) {
    // Виджет Android читает ту же базу, что и калькулятор.
    await mkdir(path.join(webDir, 'data'), { recursive: true });
    await writeFile(path.join(webDir, 'data/fina_base_times.json'), JSON.stringify(BT, null, 4) + '\n');
}
console.log(`Prepared ${site ? 'website' : 'Capacitor'} assets in ${webDir}`);
