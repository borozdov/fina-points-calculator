import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { BT } from '../js/data/constants.js';
import { calculate, tablePath } from '../js/core/Swim.js';
import { resultFromQuery } from '../js/helpers/utils.js';

const read = path => readFileSync(path, 'utf8');
const page = path => read('.' + path + 'index.html');
const tables = Object.keys(BT).flatMap(pool =>
    Object.keys(BT[pool].Men).map(eventKey => ({ pool, eventKey, path: tablePath(pool, eventKey) })));

test('35 таблиц и 490 ссылок открывают свой заплыв с тем же результатом', () => {
    assert.equal(tables.length, 35);
    const catalog = page('/tablica-ochkov/');
    for (const {pool, eventKey, path} of tables) {
        assert.ok(catalog.includes('href="' + path + '"'), path);
        const rows = [...page(path).matchAll(/<th scope="row">(\d+)<\/th>(.*?)<\/tr>/g)];
        assert.deepEqual(rows.map(row => +row[1]), [400, 500, 600, 700, 800, 900, 1000], path);
        for (const [, target, cells] of rows) {
            const links = [...cells.matchAll(/<a href="\/#swim(\?[^"]+)"[^>]*>([^<]+)<\/a>/g)];
            assert.equal(links.length, 2, path);
            for (const [i, [, query, time]] of links.entries()) {
                const raw = resultFromQuery(query.replaceAll('&amp;', '&'));
                const gender = i === 0 ? 'Men' : 'Women';
                assert.deepEqual(raw, {pool, gender, eventKey, mode: 'points', value: +target}, path);
                assert.equal(calculate(raw).timeStr, time, path);
            }
        }
    }
});

test('Справочники доступны из карты сайта, офлайн и по внутренним ссылкам', () => {
    const paths = ['/tablica-ochkov/', '/bazovye-vremena/', '/ochki-i-razryady/', '/kak-rasschitat-ochki-fina/', '/perevod-vremeni/', '/excel/', ...tables.map(t => t.path)];
    const workerPaths = read('js/table-paths.js').split('const TABLE_PATHS = ')[1].trim().slice(0, -1);
    assert.deepEqual(JSON.parse(workerPaths), paths);
    const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname);
    assert.deepEqual(urls, ['/', ...paths]);
    for (const html of [read('404.html'), page('/'), page('/qr/'), ...paths.map(page)]) {
        for (const [, href] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
            const path = href.split(/[?#]/)[0];
            assert.ok(existsSync('.' + path + (path.endsWith('/') ? 'index.html' : '')), href);
        }
    }
});
