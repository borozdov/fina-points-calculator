import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { BT } from '../js/data/constants.js';
import { Calculator } from '../js/core/Calculator.js';

const bin = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin') : '';
const out = 'tmp/widget';
mkdirSync(out, { recursive: true });
execFileSync(join(bin, 'javac'), ['-d', out,
    'android/app/src/main/java/ru/borozdov/finapoints/WidgetScoring.java', 'test/WidgetTest.java']);
const bases = Object.values(BT).flatMap(genders => Object.values(genders).flatMap(Object.values));
const results = execFileSync(join(bin, 'java'),
    ['-cp', out, 'ru.borozdov.finapoints.WidgetTest', ...bases.map(String)], {maxBuffer: 8 * 1024 * 1024});
let offset = 0;
for (const base of bases) {
    for (let points = 1; points <= 9999; points++) {
        const time = Calculator.calcTime(base, points);
        assert.equal(results.readInt32BE(offset), Math.round(time * 100));
        assert.equal(results.readInt32BE(offset + 4), Calculator.calcPts(base, time));
        offset += 8;
    }
}
assert.equal(offset, results.length);
console.log('Виджет и веб совпали для ' + offset / 8 + ' целей');
