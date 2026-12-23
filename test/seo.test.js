import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { BASE_TIMES, BT, STD_MAP } from '../js/data/constants.js';
import { Calculator } from '../js/core/Calculator.js';
import { GENDERS, POOLS, calculate } from '../js/core/Swim.js';
import { resultFromQuery } from '../js/helpers/utils.js';

const origin = 'https://fina.borozdov.ru';
const read = path => readFileSync(path, 'utf8');
const page = path => read('.' + path + 'index.html');
const sitemap = read('sitemap.xml');
const routes = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => {
    const { origin: site, pathname } = new URL(url);
    assert.equal(site, origin);
    assert.equal(url, origin + pathname);
    assert.ok(pathname.endsWith('/'));
    return pathname;
});

test('Страницы из карты доступны за два перехода, без параметров и без JavaScript', () => {
    assert.ok(read('robots.txt').includes('Sitemap: ' + origin + '/sitemap.xml'));
    assert.doesNotMatch(read('robots.txt'), /^Disallow:\s*\/\s*$/m);
    assert.equal(new Set(routes).size, routes.length);
    const dates = [...sitemap.matchAll(/<lastmod>(.*?)<\/lastmod>/g)];
    assert.equal(dates.length, routes.length);
    for (const [, date] of dates) assert.ok(Date.parse(date) <= Date.now());
    const visited = new Set(['/']);
    for (let i = 0; i < 2; i++) {
        for (const path of [...visited]) {
            const source = page(path).replace(/<(script|dialog)\b[^>]*>[\s\S]*?<\/\1>/g, '');
            for (const [, url] of source.matchAll(/<a [^>]*href="(\/[^"]*)"/g)) {
                assert.ok(!url.startsWith('/?'), url);
                if (routes.includes(url)) visited.add(url);
            }
        }
    }
    assert.deepEqual(visited, new Set(routes));
    for (const source of [page('/qr/'), read('404.html')]) {
        assert.match(source, /name="robots" content="noindex"/);
    }
});

test('Одна каноническая ссылка, уникальные названия и описания, разметка совпадает с адресом', () => {
    const titles = new Set(), summaries = new Set(), headings = new Set(), images = new Set();
    for (const path of routes) {
        const html = page(path);
        const one = regex => {
            const matches = [...html.matchAll(regex)];
            assert.equal(matches.length, 1, path + ' ' + regex);
            return matches[0][1];
        };
        const title = one(/<title>(.*?)<\/title>/g);
        const summary = one(/<meta name="description" content="([^"]+)"/g);
        const heading = one(/<h1>(.*?)<\/h1>/g).replace(/<[^>]+>/g, '');
        for (const [set, text] of [[titles, title], [summaries, summary], [headings, heading]]) {
            assert.ok(text.trim() && !set.has(text), path + ' ' + text);
            set.add(text);
        }
        assert.equal(one(/<link rel="canonical" href="(.*?)"/g), origin + path);
        assert.equal(one(/property="og:url" content="(.*?)"/g), origin + path);
        assert.equal(one(/property="og:title" content="(.*?)"/g), title);
        assert.equal(one(/property="og:description" content="(.*?)"/g), summary);
        const image = one(/property="og:image" content="(.*?)"/g);
        assert.equal(new URL(image).origin, origin);
        assert.ok(existsSync('.' + new URL(image).pathname));
        assert.ok(!images.has(image), image);
        images.add(image);
        assert.equal(one(/name="twitter:image" content="(.*?)"/g), image);
        assert.doesNotMatch(html, /noindex|nofollow|undefined|NaN/);
        const data = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g)].map(([, s]) => JSON.parse(s));
        if (path === '/') {
            assert.equal(data[0]['@type'], 'WebSite');
            assert.equal(data[0].url, origin + '/');
            assert.match(html, /name="yandex-verification" content="[a-f0-9]{16}"/);
            assert.match(html, /name="google-site-verification" content="[\w-]{32,}"/);
            continue;
        }
        const crumbs = data.find(d => d['@type'] === 'BreadcrumbList').itemListElement;
        assert.ok(crumbs.length >= 2);
        crumbs.forEach(({ name, item, position }, index) => {
            assert.ok(html.includes('>' + name + '</'), name);
            assert.equal(position, index + 1);
            if (index < crumbs.length - 1) assert.ok(routes.includes(new URL(item).pathname));
        });
        const file = html.match(/href="([^"]+\.csv)" download/);
        const dataset = data.find(d => d['@type'] === 'Dataset');
        assert.equal(!!dataset, !!file, path);
        if (file) {
            assert.equal(dataset.url, origin + path);
            assert.equal(dataset.name, heading);
            assert.equal(dataset.distribution.contentUrl, origin + file[1]);
            assert.equal(dataset.distribution.encodingFormat, 'text/csv');
            assert.ok(dataset.isBasedOn.includes(BASE_TIMES.source));
        }
    }
});

test('В шапке название и подпись автора ведут по разным ссылкам, иконка остаётся во вкладке', () => {
    for (const html of [...routes.map(page), page('/qr/'), read('404.html')]) {
        const header = html.match(/<header[\s\S]*?<\/header>/)[0];
        const product = header.match(/<a class="product" href="\/"[^>]*>(.*?)<\/a>/)[1];
        assert.match(product, /FINA Points/);
        assert.doesNotMatch(product, /<svg|<img/);
        const link = header.match(/<a class="byline" (.*?)>BY BOROZDOV<\/a>/)[1];
        assert.equal(new URL(link.match(/href="([^"]+)"/)[1]).origin, 'https://borozdov.ru');
        assert.match(link, /target="_blank"/);
        assert.match(link, /rel="author noopener"/);
        assert.ok(html.includes('rel="icon" href="/assets/img/icon.svg"'));
    }
});

test('Сайт и блог автора доступны из подвала всех страниц', () => {
    const pages = [...routes.map(page), page('/qr/'), read('404.html')];
    for (const html of pages) {
        const footer = html.match(/<footer[\s\S]*?<\/footer>/)[0];
        for (const [id, url] of [['author-exit', 'https://borozdov.ru/'], ['blog-exit', 'https://blog.borozdov.ru/']]) {
            const links = [...footer.matchAll(/<a [^>]*>/g)].filter(([tag]) => tag.includes('id="' + id + '"'));
            assert.equal(links.length, 1);
            const tag = links[0][0];
            assert.equal(tag.match(/href="([^"?]+)/)[1], url);
            assert.match(tag, /target="_blank"/);
            assert.match(tag, /rel="[^"]*\bnoopener\b/);
        }
    }
});

test('Все ссылки из справочников передают правильные время и очки', () => {
    let links = 0;
    for (const path of routes) {
        for (const [, query, text] of page(path).matchAll(/href="\/#swim\?([^"]+)"[^>]*>([^<]+)<\/a>/g)) {
            const raw = resultFromQuery(query.replaceAll('&amp;', '&'));
            const result = calculate(raw);
            assert.ok(result, path + ' ' + query);
            const value = text.replace(' с', '').replace(' очк. FINA', '').replace(',', '.');
            const expected = path === '/ochki-i-razryady/' || path === '/excel/' ? result.ptsStr : result.timeStr;
            assert.equal(value, expected, path + ' ' + query);
            links++;
        }
    }
    assert.ok(links >= 490 + 630 + 70);
});

test('Каждая строка трёх CSV совпадает с базой, формулой и нормативами', () => {
    for (const [name, count] of [['base-times', 70], ['fina-points', 490], ['ranks', 630]]) {
        const rows = read('excel/' + name + '.csv').trim().split(/\r?\n/).slice(1);
        assert.equal(new Set(rows).size, count);
        assert.equal(rows.length, count);
        for (const line of rows) {
            const [length, who, dist, stroke, from, to, value, time, points] = line.split(',');
            const pool = Object.keys(POOLS).find(k => POOLS[k] === +length);
            const gender = Object.keys(GENDERS).find(k => GENDERS[k] === who);
            const event = dist + 'm ' + Object.keys(STD_MAP).find(k => STD_MAP[k] === stroke);
            const base = BT[pool][gender][event];
            assert.equal(from, BASE_TIMES[pool].from);
            assert.equal(to, BASE_TIMES[pool].to);
            if (name === 'base-times') assert.equal(+value, base);
            if (name === 'fina-points') assert.equal(+time, Calculator.calcTime(base, +value));
            if (name === 'ranks') {
                assert.equal(+time, new Map(Calculator.getStandards(pool, gender, event)).get(value));
                assert.equal(+points, Calculator.calcPts(base, +time));
            }
        }
    }
});
