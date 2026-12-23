// npm run build:web && npm run test:ui. Браузер работает только с локальной сборкой www.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const root = fileURLToPath(new URL('../www/', import.meta.url));
const types = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json',
    '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml',
    '.csv': 'text/csv', '.ico': 'image/x-icon', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
};
let update = false;
const server = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname.replace(/\/$/, '/index.html');
    const file = resolve(root, '.' + path);
    if (!file.startsWith(resolve(root) + sep)) return response.writeHead(404).end();
    try {
        let data = await readFile(file);
        if (path === '/sw.js' && update) data = data.toString().replace(/fina-calc-v\d+/, 'fina-calc-vTest');
        response.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream' }).end(data);
    } catch {
        response.writeHead(404).end();
    }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port;
const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const executablePath = process.env.CHROME_PATH || (existsSync(macChrome) ? macChrome : undefined);
const safari = process.env.BROWSER === 'webkit';
const errors = [];
const audits = [];
let browser;

async function start(options = {}) {
    const ctx = await browser.newContext({ colorScheme: 'dark', reducedMotion: 'reduce', ...options });
    const page = await ctx.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', res => {
        if (res.status() >= 400) errors.push(`${res.status()} ${res.url()}`);
    });
    page.setDefaultTimeout(7500);
    return page;
}

async function settle(page) {
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
}

async function audit(page, label) {
    if (safari) return;
    if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({path: 'node_modules/axe-core/axe.min.js'});
    const violations = await page.evaluate(async () => {
        const report = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] } });
        return report.violations.map(v => ({ id: v.id, targets: v.nodes.slice(0, 3).map(n => [n.target, n.failureSummary]) }));
    });
    if (violations.length) audits.push({label, violations});
}

async function fits(page, label) {
    await settle(page);
    const issues = await page.evaluate(() => {
        const elements = [...document.querySelectorAll('.options span, .metric, .btn, .bar, h1, .line strong, .footer, .input-box, .dialog-head')];
        const bad = elements.filter(el => el.offsetWidth && (el.scrollWidth > el.clientWidth + 2 ||
            el.getBoundingClientRect().right > innerWidth + 1 || el.getBoundingClientRect().left < -1));
        return [Math.max(0, document.documentElement.scrollWidth - innerWidth), bad.map(el => el.textContent.trim().slice(0, 38))];
    });
    if (issues[0] || issues[1].length) errors.push([label, issues]);
}

async function scenarios() {
    const page = await start({serviceWorkers: 'block'});
    const text = id => page.locator('#' + id).textContent();
    const option = value => page.locator('input[value="' + value + '"] + span').click();
    const choose = key => page.locator('#event-grid input[value="' + key + '"] + span').click();
    const click = id => page.locator('#' + id).click();
    await page.goto(origin);
    assert.equal(await text('metric'), '19.90');
    await audit(page, 'Начало');
    await page.fill('#t-quick', '27,01');
    assert.equal(await text('metric'), '399');
    await click('change-input');
    assert.equal(await page.inputValue('#t-s'), '27');
    assert.equal(await page.inputValue('#t-h'), '01');
    await page.fill('#t-s', '60');
    assert.ok(await page.isVisible('#error'));
    assert.ok(!await page.isVisible('#result'));
    await page.fill('#t-s', '27');
    await page.fill('#t-h', '00');
    await click('change-input');
    assert.equal(await text('metric'), '400');
    await click('save');
    assert.equal(await text('fav-count'), '1');
    await option('points');
    await page.fill('#p-in','400');
    assert.equal(await text('metric'), '27.00');
    await option('Women');
    assert.equal(await text('metric'), '30.98');
    await option('time');
    assert.equal(await text('metric'), '604');
    await option('points');
    await page.fill('#p-in', '2.1');
    assert.ok(!await page.isVisible('#result'));
    await option('Medley');
    await choose('100m Medley');
    await option('LCM');
    assert.equal(await page.locator('#event-grid input:checked').inputValue(), '200m Medley');
    await option('Freestyle');
    await choose('1500m Freestyle');
    await page.fill('#p-in', '1');
    assert.equal(await text('metric'), '153:24.80');
    await click('pace-label');
    assert.equal(await page.locator('#splits-list tr').count(), 30);
    assert.equal(await page.locator('#splits-list tr:last-child td:last-child').textContent(), '153:24.80');
    await page.keyboard.press('Escape');
    await click('theme-toggle');
    assert.equal(await page.getAttribute('html', 'data-theme'), 'titan');
    await audit(page, 'Длинное время');
    const sizes = [[320,568],[341,718],[360,740],[375,812],[386,750],[390,844],[430,932],
        [501,800],[560,900],[700,740],[701,768],[768,1024],[900,760],[901,724],[1024,768],
        [1091,820],[1280,800],[1440,900],[1920,1080]];
    for (const theme of ['titan','obsidian']) {
        if (theme === 'obsidian') await click('theme-toggle');
        for (const [width, height] of sizes) {
            await page.setViewportSize({width, height});
            await fits(page, theme + width);
        }
    }
    await page.setViewportSize({width:390, height:844});
    await click('share');
    await page.waitForSelector('#share-preview canvas');
    await fits(page, 'Карточка');
    await audit(page, 'Поделиться');
    await page.keyboard.press('Escape');
    await click('save');
    await click('fav-toggle');
    assert.equal(await page.locator('.saved-row').count(),2);
    await audit(page, 'Избранное');
    await page.locator('.saved-row:last-child button').first().click();
    assert.equal(await text('metric'),'400');
    await click('fav-toggle');
    await click('clear-history');
    await click('accept-clear');
    assert.equal(await page.getAttribute('#save','aria-pressed'),'false');
    await page.locator('#toast button').click();
    assert.equal(await page.getAttribute('#save','aria-pressed'),'true');
    await click('theme-toggle');
    await page.reload();
    assert.equal(await page.getAttribute('html','data-theme'),'titan');
    assert.equal(await text('fav-count'),'2');
    assert.equal(await text('metric'), '400');
    await page.goto(origin+'/?mode=points');
    assert.ok(await page.isVisible('#p-in'));
    await page.goto(origin+'/tablica-ochkov/');
    await page.fill('#filter','50');
    assert.equal(await page.locator('.event-links li:visible').count(),8);
    await page.fill('#filter','50 комплекс');
    assert.ok(await page.isVisible('#no-match'));
    await page.fill('#filter','100 брасс');
    assert.equal(await page.locator('.event-links li:visible').count(),2);
    await page.fill('#filter','');
    await audit(page,'Таблицы');
    await page.locator('.event-links a').first().click();
    await page.waitForSelector('tbody td a');
    await audit(page, 'Дистанция');
    await page.locator('tbody td a').first().click();
    await page.waitForSelector('#result:not([hidden])');
    assert.equal(await text('metric'),'27.00');
    for (const route of ['/qr/','/ochki-i-razryady/','/bazovye-vremena/','/kak-rasschitat-ochki-fina/','/perevod-vremeni/','/excel/','/404.html']) {
        await page.goto(origin + route);
        if (route === '/qr/') await page.waitForSelector('#qr-container canvas');
        await audit(page, route);
        for (const width of [320,390,768,1280]) {
            await page.setViewportSize({width,height:800});
            await fits(page, route+width);
        }
    }
    await page.context().close();
    console.log('Ввод, режимы, темп, избранное, карточка, ссылки, обе темы и 19 размеров');
}

async function mobileScreen() {
    const page = await start({serviceWorkers: 'block', isMobile: true, hasTouch: true});
    const resize = (width, height) => page.setViewportSize({width, height});
    const metric = () => page.textContent('#metric');
    async function check(label) {
        await fits(page, label);
        const issues = await page.evaluate(() => {
            const {paddingTop, paddingBottom} = getComputedStyle(document.body);
            const top = visualViewport.offsetTop + parseFloat(paddingTop);
            const bottom = visualViewport.offsetTop + visualViewport.height - parseFloat(paddingBottom);
            const errors = [];
            const authors = [...document.querySelectorAll('.byline')].filter(el => el.offsetWidth);
            if (authors.length !== 1) errors.push('Не видна подпись');
            for (const link of authors) {
                const brand = getComputedStyle(document.querySelector('.product'));
                const caption = getComputedStyle(link);
                if (caption.fontWeight !== brand.fontWeight || caption.fontFamily !== brand.fontFamily ||
                    parseFloat(caption.fontSize) >= parseFloat(brand.fontSize)) errors.push('Шрифт подписи');
                const r = link.getBoundingClientRect();
                if (!link.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) errors.push('Подпись перекрыта');
            }
            if (document.documentElement.scrollHeight > innerHeight || scrollY) errors.push('Прокрутка');
            for (const el of document.querySelectorAll('.input-box, #score, #metric, #error, #save, #share, #reset, #open-menu, #pace-label, #done')) {
                if (!el.offsetWidth) continue;
                const r = el.getBoundingClientRect();
                if (r.top < top - 1 || r.bottom > bottom + 1) errors.push(el.id);
                if (el.matches('button') && !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) {
                    errors.push('Перекрыта кнопка ' + el.id);
                }
            }
            return errors;
        });
        assert.deepEqual(issues, [], label);
    }

    // Проверяем реальные строки кнопок после изменения стиля, бассейна и поворота.
    async function distanceRows() {
        await settle(page);
        return page.locator('#event-grid span:visible').evaluateAll(buttons => {
            const rows = new Map();
            for (const button of buttons) {
                const y = Math.round(button.getBoundingClientRect().top);
                if (!rows.has(y)) rows.set(y, []);
                rows.get(y).push(button.textContent);
            }
            return [...rows.values()];
        });
    }
    const freestyle = [['50', '100', '200'], ['400', '800', '1500']];
    await resize(692, 726);
    await page.goto(origin);
    assert.deepEqual(await distanceRows(), freestyle);
    await page.click('#event-grid input[value="1500m Freestyle"] + span');
    await page.click('input[value=LCM] + span');
    await page.click('input[value=Women] + span');
    for (const [w, h] of [[390, 844], [844, 390], [568, 320], [320, 568]]) {
        await resize(w, h);
        assert.deepEqual(await distanceRows(), freestyle);
        assert.equal(await page.inputValue('#event-grid input:checked'), '1500m Freestyle');
        await check('Вольный стиль ' + w + '×' + h);
    }
    await resize(692, 726);
    for (const style of ['Backstroke', 'Breaststroke', 'Butterfly', 'Medley']) {
        await page.click('input[value="' + style + '"] + span');
        assert.deepEqual(await distanceRows(), [style === 'Medley' ? ['200', '400'] : ['50', '100', '200']]);
    }
    await page.click('#reset');
    await resize(320, 568);
    assert.deepEqual(await distanceRows(), freestyle);
    await check('Маленький экран');
    await page.fill('#t-quick', '1:61.09');
    assert.ok(await page.isVisible('#error'));
    await check('Сообщение об ошибке');
    await page.fill('#t-quick', '2701');
    assert.equal(await metric(), '399');
    assert.equal(await page.textContent('#time-readout'), ' · 27.01');
    await check('Быстрый ввод');
    await audit(page, 'Телефон');
    await resize(320, 324);
    assert.ok(await page.isVisible('#done'));
    assert.ok(await page.isVisible('#save'));
    await check('Клавиатура');
    await page.tap('#done');
    await resize(320, 480);
    await page.selectOption('#style-select', 'Medley');
    await page.selectOption('#event-select', '100m Medley');
    await page.tap('input[value=LCM] + span');
    assert.equal(await page.inputValue('#event-select'), '200m Medley');
    await check('Компактный выбор');
    await page.tap('#open-menu');
    assert.ok(await page.isVisible('#mobile-menu #excel'));
    assert.ok(await page.isVisible('#mobile-menu #author-exit'));
    assert.ok(await page.isVisible('#mobile-menu #blog-exit'));
    assert.equal(await page.getAttribute('#mobile-menu .table-link', 'href'), '/tablica-ochkov/lcm/200-kompleks/');
    await audit(page, 'Мобильное меню');
    await page.tap('#mobile-menu [data-action=help]');
    assert.ok(await page.isVisible('#guide-dialog'));
    await page.keyboard.press('Escape');
    await page.waitForSelector('#guide-dialog', {state: 'hidden'});
    await resize(390, 844);
    assert.equal(await page.inputValue('#event-grid input:checked'), '200m Medley');
    await page.evaluate(() => {
        document.body.style.setProperty('--safe-top', '47px');
        document.body.style.setProperty('--safe-area-inset-bottom', '34px');
    });
    await check('Вырез экрана и нижняя панель');
    // Safari может сдвинуть видимую область, сохраняя прежний innerHeight.
    await page.focus('#t-quick');
    await page.evaluate(() => {
        Object.defineProperties(visualViewport, {
            height: {configurable: true, value: 410},
            offsetTop: {configurable: true, value: 142}
        });
        visualViewport.dispatchEvent(new Event('resize'));
    });
    await check('Клавиатура поверх страницы');
    await page.evaluate(() => {
        delete visualViewport.height;
        delete visualViewport.offsetTop;
        visualViewport.dispatchEvent(new Event('resize'));
    });
    await page.click('#reset');
    await page.click('input[value=points] + span');
    await page.fill('#p-in', '999');
    assert.ok(await page.isVisible('#metric-note'));
    await check('Фактические очки');
    await page.goto(origin + '/?pool=lcm&sex=f&stroke=free&d=1500&mode=points&p=1');
    for (const [w, h] of [[280, 600], [320, 500], [375, 667], [448, 260], [490, 296], [568, 320], [844, 390], [932, 430]]) {
        await resize(w, h);
        assert.equal(await metric(), '153:24.80');
        assert.ok(await page.isVisible('#share'));
        await check('Длинное время ' + w + '×' + h);
    }
    await page.focus('#p-in');
    await resize(480, 115);
    await check('Клавиатура на маленьком экране');
    await resize(818, 165);
    await check('Клавиатура в альбомной ориентации');
    await page.tap('#save');
    assert.equal(await page.getAttribute('#save', 'aria-pressed'), 'true');
    await resize(568, 320);
    await page.click('#share');
    await page.waitForSelector('#share-preview canvas');
    await page.waitForSelector('#send:enabled');
    const dialogFits = () => page.evaluate(() => {
        const dialog = document.querySelector('dialog[open]');
        return dialog.scrollWidth === dialog.clientWidth && dialog.scrollHeight === dialog.clientHeight;
    });
    assert.ok(await dialogFits(), 'Карточка в альбомной ориентации');
    await page.click('#sharing [data-close]');
    await page.click('#open-menu');
    assert.ok(await dialogFits(), 'Меню в альбомной ориентации');
    await page.click('#mobile-menu [data-action=qr-btn]');
    await page.waitForSelector('#qr-container canvas');
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight));
    await page.context().close();
    console.log('Калькулятор на одном экране, поворот, клавиатура, меню и короткие списки');
}

async function edgeCases() {
    const page = await start({ serviceWorkers: 'block' });
    await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {get() { throw new DOMException('Blocked', 'SecurityError'); }});
    });
    await page.goto(origin + '/?pool=lcm&sex=m&stroke=medley&d=100&mode=time&t=50');
    assert.equal(await page.textContent('#metric'), '19.90');
    await page.fill('#t-quick','1:62');
    assert.ok(!await page.isVisible('#result'));
    await page.fill('#t-quick','0012345');
    assert.ok(!await page.isVisible('#result'));
    await page.fill('#t-quick','27');
    await page.click('#save');
    assert.equal(await page.textContent('#fav-count'), '1');
    await page.click('#theme-toggle');
    assert.equal(await page.getAttribute('html','data-theme'), 'titan');
    await page.context().close();

    const legacy = await start({ serviceWorkers: 'block' });
    await legacy.addInitScript(() => {
        localStorage.setItem('fina_lik','light');
        const raw = {pool:'SCM', gender:'Men', mode:'time', value:27, eventKey:'50m Freestyle'};
        localStorage.setItem('fina_favs',JSON.stringify([
            {id:1, input:'27.00', event:'50 в/с', result:'400 очк.', raw},
            {id:2, input:'27.00', event:'<i>Строка</i>', result:'400 очк.'}, null
        ]));
    });
    await legacy.goto(origin);
    assert.equal(await legacy.getAttribute('html','data-theme'), 'titan');
    await legacy.click('#fav-toggle');
    assert.equal(await legacy.locator('.saved-row').count(), 2);
    assert.equal(await legacy.locator('.saved-row i').count(), 0);
    await legacy.locator('.saved-row button').first().click();
    assert.equal(await legacy.textContent('#metric'), '400');
    assert.equal(await legacy.getAttribute('#save','aria-pressed'), 'true');
    await legacy.locator('input[value="Women"] + span').click();
    assert.equal(await legacy.getAttribute('#save','aria-pressed'), 'false');
    await legacy.click('#reset');
    await legacy.locator('input[name="pool"]:checked').focus();
    await legacy.keyboard.press('ArrowRight');
    assert.equal(await legacy.textContent('#metric'),'20.91');
    await legacy.context().close();
    console.log('Запрет хранения, старые данные, клавиатура и неверные ссылки');
}

async function nativeLinks() {
    const page = await start({serviceWorkers:'block'});
    await page.addInitScript(() => {
        window.Capacitor = {
            isNativePlatform: () => true,
            Plugins: {
                Browser: { open: async ({url}) => { window.openedUrl = url; } },
                Filesystem: { writeFile: async ({path}) => ({uri:'file:///' + path}) },
                Share: { share: async ({files}) => { window.sharedFiles = files; } }
            }
        };
    });
    await page.goto(origin);
    assert.ok(!await page.isVisible('#install-btn'));
    await page.fill('#t-quick','27,01');
    for (const selector of ['.identity .byline', '#author-exit', '#blog-exit']) {
        const link = page.locator(selector);
        await link.click();
        assert.equal(await page.evaluate(() => window.openedUrl), await link.getAttribute('href'));
        assert.equal(await page.textContent('#metric'), '399');
    }
    await page.click('#change-input');
    await page.click('#qr-btn');
    await page.waitForURL('**/qr/index.html');
    await page.waitForSelector('#qr-container canvas');
    await page.locator('.back').click();
    await page.waitForSelector('#result:not([hidden])');
    assert.equal(await page.textContent('#metric'),'399');
    assert.equal(await page.inputValue('#t-h'), '01');
    assert.ok(await page.isVisible('#parts'));
    await page.click('#reset');
    await page.locator('#guide .table-link').click();
    await page.waitForURL('**/tablica-ochkov/scm/50-volnyy-stil/index.html');
    await page.click('#excel');
    await page.waitForFunction(() => window.sharedFiles?.[0]?.endsWith('.xlsx'));
    await page.locator('tbody a').first().click();
    await page.waitForSelector('#result:not([hidden])');
    assert.equal(await page.textContent('#metric'), '27.00');
    await page.fill('#p-in','755');
    await page.locator('input[value="LCM"] + span').click();
    await page.click('#qr-btn');
    await page.waitForURL('**/qr/index.html');
    await page.goBack();
    await page.waitForSelector('#result:not([hidden])');
    assert.equal(await page.inputValue('#p-in'), '755');
    assert.ok(await page.isChecked('input[value="LCM"]'));
    await page.click('#share');
    await page.waitForSelector('#share-preview canvas');
    await page.click('#send');
    await page.waitForFunction(() => window.sharedFiles?.[0]?.endsWith('.png'));
    await page.context().close();
    console.log('Переходы Capacitor и передача файлов с тестовыми адаптерами');
}


async function references() {
    const page = await start({serviceWorkers: 'block', viewport:{width: 320, height: 568}});
    const sitemap = await readFile(join(root, 'sitemap.xml'), 'utf8');
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    for (const url of urls) {
        const path = new URL(url).pathname;
        await page.goto(origin + path);
        const meta = await page.evaluate(() => ({
            canonical: document.querySelector('link[rel=canonical]')?.href,
            records: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => JSON.parse(s.textContent)['@type']),
            heading: document.querySelectorAll('h1').length
        }));
        assert.equal(meta.canonical, url);
        assert.equal(meta.heading, 1);
        assert.ok(meta.records.includes(path === '/' ? 'WebSite' : 'BreadcrumbList'));
        if (path === '/') continue;
        await fits(page, path);
        const wide = await page.locator('.scroll').evaluateAll(nodes => nodes.filter(n => n.scrollWidth > n.clientWidth + 1).length);
        assert.equal(wide, 0, path);
    }
    await page.goto(origin + '/ochki-i-razryady/');
    for (const [group, label] of [['top', 'МСМК'], ['senior', 'I'], ['junior', 'I юн']]) {
        await page.locator('input[value="' + group + '"] + span').click();
        const names = await page.locator('table').first().locator('thead th:visible').allTextContents();
        assert.equal(names.length, 4);
        assert.equal(names[1], label);
    }

    const descriptions = await page.locator('tbody td a').evaluateAll(links => links.map(link =>
        link.getAttribute('aria-describedby').split(' ').map(id => document.getElementById(id)?.textContent)));
    assert.equal(descriptions.length, 630);
    assert.ok(descriptions.every(row => row.length === 3 && row.every(Boolean)));
    assert.deepEqual(descriptions[0], ['Мужчины · бассейн 25 м', '50 м · вольный стиль', 'МСМК']);
    await page.goto(origin + '/perevod-vremeni/');
    const time = page.locator('[name="swimTime"]');
    await time.fill('1:61.00');
    assert.equal(await page.isVisible('#compare-result'), false);
    await time.fill('60,00');
    assert.match(await page.textContent('#equivalent'), /50 м · 1:02.10 · 417/);
    await page.click('#compare-result');
    await page.waitForSelector('#p-in');
    assert.equal(await page.inputValue('#p-in'), '417');
    assert.equal(await page.textContent('#metric'), '1:02.10');
    await page.click('#reset');
    assert.equal(new URL(page.url()).hash, '');
    await page.goto(origin + '/tablica-ochkov/');
    for (const term of ['100 м кролем', '100м брассом', '200 спина', '50 в/с']) {
        await page.fill('#filter', term);
        assert.equal(await page.locator('.event-links li:visible').count(), 2, term);
    }
    await page.context().close();

    const plain = await start({javaScriptEnabled: false, viewport: {width: 320, height: 568}});
    await plain.goto(origin);
    await plain.locator('noscript nav a[href="/tablica-ochkov/"]').click();
    await plain.locator('.event-links a').first().click();
    assert.equal(await plain.locator('tbody td a').first().textContent(), '27.00');
    await plain.context().close();
    console.log(`Проверен JSON-LD на всех страницах (${urls.length}), ширина 320 px, таблицы без JavaScript и сравнение бассейнов`);
}

async function offline() {
    const page = await start();
    await page.goto(origin);
    await page.fill('#t-quick','27');
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    assert.equal(await page.textContent('#metric'),'400');
    const cached = await page.evaluate(async () => {
        const names = await caches.keys();
        return (await (await caches.open(names[0])).keys()).map(request => new URL(request.url).pathname);
    });
    assert.equal(cached.filter(path => path.startsWith('/tablica-ochkov/')).length, 36);
    assert.ok(cached.includes('/excel/fina-points-calculator.xlsx'));
    await page.context().setOffline(true);
    await page.goto(origin+'/tablica-ochkov/lcm/1500-volnyy-stil/');
    await page.locator('tbody td a').first().click();
    await page.waitForSelector('#result:not([hidden])');
    assert.equal(await page.textContent('#metric'),'19:41.68');
    await page.goto(origin+'/perevod-vremeni/');
    await page.fill('[name="swimTime"]', '1:05.32');
    await page.waitForFunction(() => document.querySelector('#compare-result').hash.includes('pool=lcm'));
    await page.goto(origin+'/excel/');
    const csv = await page.evaluate(async () => (await fetch('/excel/base-times.csv')).text());
    assert.ok(csv.includes('Базовое время (с)'));
    await page.goto(origin+'/qr/');
    await page.waitForSelector('#qr-container canvas');
    await page.goto(origin+'/?mode=points');
    await page.fill('#p-in','400');
    assert.equal(await page.textContent('#metric'),'27.00');
    await page.context().setOffline(false);
    await page.evaluate(() => caches.open('unrelated-data').then(() => true));
    update = true;
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
    await page.waitForSelector('#update-btn');
    assert.equal(await page.inputValue('#p-in'),'400');
    await page.setViewportSize({width: 320, height: 568});
    assert.ok(await page.isVisible('#mobile-update'));
    assert.ok(!await page.isVisible('#update-toast'));
    await Promise.all([page.waitForEvent('load'), page.click('#mobile-update')]);
    await page.waitForSelector('#p-in:visible');
    assert.equal(await page.inputValue('#p-in'), '400');
    assert.ok((await page.evaluate(() => caches.keys())).includes('unrelated-data'));
    await page.context().close();
    console.log('Офлайн, ' + cached.length + ' файлов, обновление только по кнопке');
}

try {
    browser = safari ? await webkit.launch() : await chromium.launch({executablePath});
    await scenarios();
    await mobileScreen();
    await edgeCases();
    await nativeLinks();
    await references();
    if (!safari) await offline();
} finally {
    await browser?.close();
    server.close();
    if (errors.length || audits.length) console.error(JSON.stringify({errors, audits}, null, 2));
}
assert.deepEqual(errors, []);
assert.deepEqual(audits, []);
console.log('OK');
