import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { markPath, markStroke } from '../js/data/mark.js';

const read = path => readFileSync(path, 'utf8');
const res = 'android/app/src/main/res';

function checkPNG(buffer, size, alpha) {
    assert.equal(buffer.toString('ascii', 1, 4), 'PNG');
    assert.equal(buffer.readUInt32BE(16), size);
    assert.equal(buffer.readUInt32BE(20), size);
    assert.equal(buffer[25], alpha ? 6 : 2);
}

test('Веб-иконки имеют заявленный размер и непрозрачный фон для установки', () => {
    const icon = read('assets/img/icon.svg');
    assert.ok(icon.includes(`d="${markPath}"`) && icon.includes(`stroke-width="${markStroke}"`));
    assert.doesNotMatch(icon, /<text|prefers-color-scheme/);
    assert.ok(icon.includes('fill="#ffffff"') && icon.includes('fill="#0d0d0d"'));
    const symbol = read('assets/img/icons.svg').match(/<symbol id="fina".*?<\/symbol>/)[0];
    assert.ok(symbol.includes(`d="${markPath}"`) && symbol.includes(`stroke-width="${markStroke}"`));
    assert.ok(symbol.includes('fill="currentColor"') && symbol.includes('stroke="currentColor"'));
    assert.doesNotMatch(symbol, /<rect/);
    checkPNG(readFileSync('assets/img/favicon.png'), 120, true);
    checkPNG(readFileSync('assets/img/apple-touch-icon.png'), 180, false);
    const manifest = JSON.parse(read('manifest.json'));
    for (const {src, sizes} of manifest.icons) checkPNG(readFileSync(src), parseInt(sizes), false);
    const ico = readFileSync('favicon.ico');
    assert.equal(ico.readUInt16LE(4), 3);
    for (const [i, size] of [16, 32, 48].entries()) {
        const pos = 6 + i * 16;
        assert.equal(ico[pos], size);
        assert.equal(ico[pos + 1], size);
        checkPNG(ico.subarray(ico.readUInt32LE(pos + 12)), size, true);
    }
});

test('Значки Android используют общий контур без двойного отступа', () => {
    for (const name of ['launcher_mono', 'splash']) {
        assert.ok(read(`${res}/drawable/${name}.xml`).includes(`android:pathData="${markPath}"`));
    }
    assert.ok(read(res + '/values/styles.xml').includes('name="windowSplashScreenAnimatedIcon">@drawable/splash'));
    for (const name of ['ic_launcher', 'ic_launcher_round']) {
        const xml = read(`${res}/mipmap-anydpi-v26/${name}.xml`);
        assert.ok(xml.includes('@drawable/launcher_mono'));
        assert.doesNotMatch(xml, /<inset/);
    }
    for (const [dpi, size] of Object.entries({ldpi: 36, mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192})) {
        const base = `${res}/mipmap-${dpi}/ic_launcher`;
        checkPNG(readFileSync(base + '.png'), size, true);
        checkPNG(readFileSync(base + '_round.png'), size, true);
        checkPNG(readFileSync(base + '_foreground.png'), size * 108 / 48, true);
    }
});
