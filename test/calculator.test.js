import test from 'node:test';
import assert from 'node:assert/strict';
import { BT } from '../js/data/constants.js';
import { Calculator as C } from '../js/core/Calculator.js';
import { fmt, parseT, parsePoints, resultFromQuery, resultQuery } from '../js/helpers/utils.js';
import { calculate, splits, tablePath } from '../js/core/Swim.js';
import { StorageManager } from '../js/core/Storage.js';

const all = [];
for (const [pool, genders] of Object.entries(BT)) {
    for (const [gender, events] of Object.entries(genders)) {
        for (const [eventKey, base] of Object.entries(events)) all.push({pool, gender, eventKey, base});
    }
}

test('Время из протокола, с клавиатуры, в сотых и с переносом минуты', () => {
    for (const [s, seconds] of Object.entries({
        ' 27,5 ': 27.5, '00:59.99': 59.99, '1:2.3': 62.3, '10235': 62.35, '24': 24,
        '24.05': 24.05, '2450': 24.5, '945': 9.45, '143099': 870.99, '62,11': 62.11,
        '153:24.80': 9204.8
    })) assert.equal(parseT(s), seconds, s);
    for (const s of ['', '1:60', '1:61.11', '9999', '888888', '1234567', '123456.78', '-20', '24.009', '1e2', null]) {
        assert.ok(Number.isNaN(parseT(s)), s);
    }
    assert.equal(fmt(145.9986), '2:26.00');
    assert.equal(fmt(59.999), '1:00.00');
    for (const p of ['0', '-15', '1.1', '1e2', '10000', '']) assert.ok(Number.isNaN(parsePoints(p)));
    assert.equal(parsePoints('0800'), 800);
});

test('Порог по сотым секунды из таблиц World Aquatics 2026 и точные границы кубов', () => {
    for (const [base, pts, expected] of [
        [19.90, 400, 27], [44.84, 400, 60.85], [20.91, 400, 28.37],
        [22.83, 400, 30.98], [23.61, 400, 32.04], [920.48, 1, 9204.8],
        [44.84, 512, 56.05], [46.40, 512, 58], [105.12, 729, 116.80]
    ]) {
        assert.equal(C.calcTime(base, pts), expected);
        assert.equal(C.calcPts(base, expected), pts);
        assert.ok(C.calcPts(base, expected + .01) < pts);
    }
    assert.equal(C.calcPts(19.90, 27.01), 399);
    assert.equal(C.calcTime(19.90, 999), 19.9);
    assert.equal(C.calcPts(19.90, 19.9), 1000);
    assert.ok(Number.isNaN(C.calcTime(19.9, 0)));
    assert.ok(Number.isNaN(C.calcTime(19.9, 1.5)));
    assert.ok(Number.isNaN(C.calcTime(19.9, Infinity)));
    assert.ok(Number.isNaN(C.calcPts(0, 25)));
    assert.ok(Number.isNaN(C.calcPts(19.9, 0)));
});

test('Все 70 дисциплин, цели 1–9999. Ещё одна сотая уже не даёт цель', () => {
    assert.equal(all.length, 70);
    for (const {base} of all) {
        assert.equal(C.calcPts(base, base), 1000);
        for (let p = 1; p <= 9999; p++) {
            const t = C.calcTime(base, p);
            assert.ok(C.calcPts(base, t) >= p);
            assert.ok(C.calcPts(base, t + .01) < p);
        }
    }
});

test('Все 630 нормативов, предыдущая и следующая ступени на границе', () => {
    for (const {pool, gender, eventKey} of all) {
        const args = [pool, gender, eventKey];
        const standards = C.getStandards(...args);
        assert.equal(standards.length, 9);
        standards.forEach(([rank, time], i) => {
            assert.equal(C.getRank(...args, time), rank);
            assert.deepEqual(C.getNextRank(...args, time + .01), { rank, time });
            assert.equal(C.getNextRank(...args, time)?.rank, standards[i - 1]?.[0]);
        });
    }
    assert.deepEqual(C.getStandards('LCM', 'Men', '100m Medley'), []);
});

test('Ссылки открывают исходный заплыв, невозможные комбинации не подменяются', () => {
    for (const {pool, gender, eventKey} of all) {
        for (const mode of ['time', 'points']) {
            const raw = { pool, gender, mode, eventKey, value: mode === 'time' ? 121.03 : 750 };
            assert.deepEqual(resultFromQuery(resultQuery(raw)), raw);
        }
    }
    const prefix = '?pool=lcm&sex=f&stroke=medley&';
    for (const suffix of ['d=100&mode=time&t=30', 'd=400&mode=time&t=-4', 'd=200&mode=points&p=800.5',
        'd=200&mode=points&p=10000', 'd=200&mode=oops&t=30', 'd=200&mode=time&t=1e9']) {
        assert.equal(resultFromQuery(prefix + suffix), null);
    }
});

test('Повреждённое и недоступное хранилище не прерывают запуск', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    try {
        for (const text of ['{', '{}', '[null, 42, {"raw":{}}]']) {
            Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {getItem: () => text}});
            assert.deepEqual(StorageManager.getFavs(), []);
        }
        Object.defineProperty(globalThis, 'localStorage', {configurable: true, get() {throw Error('Blocked')}});
        assert.deepEqual(StorageManager.getFavs(), []);
        assert.equal(StorageManager.saveFavs([]), false);
    } finally {
        if (original) Object.defineProperty(globalThis, 'localStorage', original);
        else delete globalThis.localStorage;
    }
});

test('Раскладка ровным темпом заканчивается на точном результате', () => {
    for (const {pool, gender, eventKey} of all) {
        const result = calculate({pool, gender, eventKey, mode: 'time', value: 121.57});
        assert.equal(result.timeStr, '2:01.57');
        for (const step of [25, 50, 100]) {
            if (step > result.distance) continue;
            const rows = splits(result.time, result.distance, step);
            assert.equal(rows.at(-1).elapsed, result.time);
            assert.equal(rows.at(-1).metres, result.distance);
            assert.equal(rows.reduce((s,r) => s + Math.round(r.lap * 100), 0), 12157);
        }
    }
    assert.equal(new Set(all.map(({pool,eventKey}) => tablePath(pool,eventKey))).size, 35);
});

test('Соседние сотые на недостижимой цели и неверные значения', () => {
    const selected = {pool:'SCM', gender:'Men', eventKey:'50m Freestyle', mode:'points'};
    const result = calculate({...selected, value:999});
    assert.equal(result.ptsStr, '1000');
    assert.equal(result.timeStr, '19.90');
    assert.equal(result.pace, '39.80');
    assert.equal(calculate({...selected, value:0}), null);
    assert.equal(calculate({...selected, mode:'time', value:.01}).ptsStr, '>9999');
});

test('Ровно половина сотой в темпе округляется как в раскладке', () => {
    const result = calculate({pool:'LCM', gender:'Women', eventKey:'200m Breaststroke', mode:'points', value:750});
    assert.equal(result.timeStr, '2:31.39');
    assert.equal(result.pace, '1:15.70');
    assert.equal(fmt(splits(result.time, 200, 100)[0].lap), result.pace);
});
