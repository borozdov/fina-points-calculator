// Единый контур F для веб-версии, QR-кода, значков телефона и экранов запуска.
import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';
import { markPath, markStroke } from '../js/data/mark.js';

const img = 'assets/img';
const res = 'android/app/src/main/res';
const ink = '#0d0d0d';
const white = '#ffffff';
const densities = { ldpi: 36, mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const mask = 0.38 / 0.62;

function letter(color, scale = 1) {
    return `<path d="${markPath}" fill="${color}" stroke="${color}" stroke-width="${markStroke}" stroke-linejoin="round" transform="translate(50 50) scale(${scale}) translate(-50 -50)"/>`;
}

function icon(radius = 0, scale = 1, foreground = false) {
    const plate = foreground ? '' : `<rect width="100" height="100" rx="${radius}" fill="${white}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  ${plate}
  ${letter(ink, scale)}
</svg>\n`;
}

// Каждый размер получает собственный растр с одного прохода уменьшения.
function raster(svg, size, alpha = false) {
    const side = Math.max(1024, size * 2);
    const source = svg.replace('<svg ', `<svg width="${side}" height="${side}" `);
    const png = sharp(Buffer.from(source)).resize(size, size);
    if (!alpha) png.removeAlpha();
    return png.png({compressionLevel: 9}).toBuffer();
}

async function faviconICO(svg) {
    const sizes = [16, 32, 48];
    const directory = Buffer.alloc(6 + 16 * sizes.length);
    directory.writeUInt16LE(1, 2);
    directory.writeUInt16LE(sizes.length, 4);
    const chunks = [directory];
    let offset = directory.length;
    for (const [i, size] of sizes.entries()) {
        const png = await raster(svg, size, true);
        const pos = 6 + 16 * i;
        directory[pos] = directory[pos + 1] = size;
        directory.writeUInt16LE(1, pos + 4);
        directory.writeUInt16LE(32, pos + 6);
        directory.writeUInt32LE(png.length, pos + 8);
        directory.writeUInt32LE(offset, pos + 12);
        chunks.push(png);
        offset += png.length;
    }
    await writeFile('favicon.ico', Buffer.concat(chunks));
}

// В шапке только буква, в цвет названия. Подложка остаётся у иконок приложения.
const spriteFile = `${img}/icons.svg`;
const sprite = await readFile(spriteFile, 'utf8');
const symbol = `  <symbol id="fina" viewBox="0 0 100 100"><path d="${markPath}" fill="currentColor" stroke="currentColor" stroke-width="${markStroke}" stroke-linejoin="round"/></symbol>`;
await writeFile(spriteFile, sprite.replace(/  <symbol id="fina".*<\/symbol>\n/, '').replace('</svg>', symbol + '\n</svg>'));

const favicon = icon(16);
await writeFile(`${img}/icon.svg`, favicon);
await faviconICO(favicon);
await writeFile(`${img}/favicon.png`, await raster(favicon, 120, true));
for (const size of [180, 192, 512]) {
    const name = size === 180 ? 'apple-touch-icon' : 'icon-' + size;
    await writeFile(`${img}/${name}.png`, await raster(icon(), size));
}
await writeFile(`${img}/icon-maskable-512.png`, await raster(icon(0, mask), 512));

for (const [density, size] of Object.entries(densities)) {
    const base = `${res}/mipmap-${density}/ic_launcher`;
    // До Android 8 форму задаёт сам значок. Начиная с Android 8 её выбирает лаунчер.
    await writeFile(base + '.png', await raster(favicon, size, true));
    await writeFile(base + '_round.png', await raster(icon(50), size, true));
    await writeFile(base + '_foreground.png', await raster(icon(0, mask, true), size * 108 / 48, true));
}

// Одна система координат для буквы и подписи. Android масштабирует весь знак
// целиком, даже когда на экране запуска меняется плотность пикселей.
const nativeLetter = color => `<path android:pathData="${markPath}" android:fillColor="${color}"
            android:strokeColor="${color}" android:strokeWidth="${markStroke}" android:strokeLineJoin="round" />`;

await writeFile(`${res}/drawable/launcher_mono.xml`, `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="100" android:viewportHeight="100">
    <group android:pivotX="50" android:pivotY="50" android:scaleX="${mask.toFixed(6)}" android:scaleY="${mask.toFixed(6)}">
        ${nativeLetter('#FF000000')}
    </group>
</vector>
`);

const widget = await readFile(`${res}/drawable/widget_signature.xml`, 'utf8');
const groups = widget.match(/    <group[\s\S]*<\/group>/)[0]
    .replaceAll('@color/widget_text', '@color/widget_dim').replace(/^/gm, '    ');
await writeFile(`${res}/drawable/splash.xml`, `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="192dp" android:height="192dp"
    android:viewportWidth="288" android:viewportHeight="288">
    <group android:translateX="104" android:translateY="89" android:scaleX="0.8" android:scaleY="0.8">
        ${nativeLetter('@color/widget_text')}
    </group>
    <group android:translateX="78.165" android:translateY="169" android:scaleX="0.009" android:scaleY="0.009">
${groups}
    </group>
</vector>
`);

const signature = await readFile(`${img}/signature.svg`, 'utf8');
async function splash(file, width, height) {
    const side = Math.min(width, height);
    const stamp = signature.replace('<svg ', '<svg x="30" y="60" width="40" height="4.2" ')
        .replace('fill="#0c0c0c"', 'fill="#6b6b6b"');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
        <rect width="100%" height="100%" fill="${white}"/>
        <g transform="translate(${width/2} ${height/2}) scale(${side/100}) translate(-50 -54)">
            ${letter(ink, 0.12 / 0.62)}
            ${stamp}
        </g>
    </svg>`;
    await sharp(Buffer.from(svg)).removeAlpha().png({compressionLevel: 9}).toFile(file);
}

for (const [w, h] of [[750, 1334], [828, 1792], [1125, 2436], [1179, 2556], [1290, 2796]]) {
    await splash(`assets/splash/splash-${w}x${h}.png`, w, h);
}
