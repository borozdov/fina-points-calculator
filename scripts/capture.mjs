// Переснять витрину установки и OG с теми же шрифтами и знаками, что у приложения.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || (existsSync(macChrome) ? macChrome : undefined)
});
const origin = 'http://localhost';
const page = await browser.newPage({
    serviceWorkers: 'block', reducedMotion: 'reduce', viewport: {width:480, height:1000}
});
await page.route('**/*', route => {
    const url = new URL(route.request().url());
    const path = resolve('.' + url.pathname.replace(/\/$/, '/index.html'));
    if (url.origin !== origin || !path.startsWith(process.cwd() + sep)) return route.abort();
    return route.fulfill({path});
});

async function capture(path, options = {}) {
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    await page.screenshot({path, ...options});
}

try {
    await page.emulateMedia({colorScheme: 'dark'});
    await page.goto(origin + '/?pool=scm&sex=m&stroke=free&d=100&mode=time&t=58.35');
    await page.waitForSelector('#metric:not(:empty)');
    await capture('assets/screenshots/calc-time.png');
    await page.emulateMedia({colorScheme: 'light'});
    await page.goto(origin + '/?pool=lcm&sex=f&stroke=breast&d=200&mode=points&p=750');
    await page.waitForSelector('#metric:not(:empty)');
    await capture('assets/screenshots/calc-points.png');

    await page.setViewportSize({width: 1200, height: 630});
    await page.setContent(`<!doctype html>
        <html lang="ru" data-theme="obsidian"><head><meta charset="utf-8">
        <link rel="stylesheet" href="/css/fonts.css"><link rel="stylesheet" href="/css/tokens.css">
        <link rel="stylesheet" href="/css/style.css"><style>
            body {position:relative; isolation:isolate; justify-content:space-between; align-items:start; padding:64px 72px; background:var(--bz-inset); overflow:hidden}
            .product {font-size:40px;gap:18px} h1 {font-size:86px;line-height:1.04;font-weight:900}
            .product img {border-radius:16%;outline:1px solid var(--bz-line)}
            .wave {inset: 0 -6% -8% 34%;opacity:.62}
            .line {min-height:32px;color:var(--bz-muted);font-size:26px;font-weight:500}
            .signature {width:216px;height:26px}
        </style></head><body>
        <div class="wave"></div>
        <div class="product"><img src="/assets/img/icon.svg" width="56" height="56" alt="">FINA Points</div>
        <h1>Калькулятор<br>очков FINA</h1>
        <div class="line"><span class="signature"></span>fina.borozdov.ru</div>
        </body></html>`);
    await capture('assets/img/og-card.png');

    // Карточки справочников храним отдельно от ресурсов приложения и офлайн-кэша.
    // Берём заголовок и строку на 700 очков из готового HTML, чтобы числа совпадали.
    await mkdir('assets/social', {recursive: true});
    const sitemap = await readFile('sitemap.xml', 'utf8');
    const source = await browser.newPage({javaScriptEnabled: false, serviceWorkers: 'block'});
    await source.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin || route.request().resourceType() !== 'document') return route.abort();
        return route.fulfill({ path: '.' + url.pathname + 'index.html' });
    });
    await page.addStyleTag({content: `
        .wave { inset: 0 -5% -12% 48%; opacity: .44 }
        .card { position: absolute; inset: 164px 68px 126px; display: flex; flex-direction: column; justify-content: center; gap: 24px }
        .card h1 { max-width: 950px; font-size: 72px; text-wrap: balance; line-height: 1.08 }
        .card p { font-size: 32px; color: var(--bz-soft); font-weight: 500 }
        .card b { font: 600 34px var(--bz-font-mono); color: var(--bz-ink); margin-left: 8px; margin-right: 44px }
        .product span { color: var(--bz-soft); font-size: 29px; margin-left: 16px; font-weight: 500 }
        .line { margin-top:auto }
    `});
    await page.locator('h1').evaluate(h1 => {
        h1.outerHTML = '<div class="card"><h1></h1><p></p></div>';
        document.querySelector('.product').append(document.createElement('span'));
    });
    const subtitles = {
        '/tablica-ochkov/': 'От 400 до 1000 очков · 25 и 50 м',
        '/bazovye-vremena/': 'World Aquatics · 1000 очков',
        '/ochki-i-razryady/': 'От III юношеского до МСМК · ЕВСК 2026–2029',
        '/kak-rasschitat-ochki-fina/': 'Формула World Aquatics · пример на 50 м',
        '/perevod-vremeni/': 'Сравнение по очкам FINA',
        '/excel/': 'Калькулятор и протокол на 500 заплывов'
    };
    for (const [, url] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
        const path = new URL(url).pathname;
        if (path === '/') continue;
        await source.goto(origin + path);
        const info = await source.evaluate(() => {
            const row = [...document.querySelectorAll('tbody tr')].find(tr => tr.cells[0].textContent === '700');
            return {
                title: document.querySelector('h1').firstChild.textContent.trim(),
                pool: document.querySelector('.course')?.textContent,
                times: row ? [row.cells[1].textContent, row.cells[2].textContent] : null,
                file: new URL(document.querySelector('meta[property="og:image"]').content).pathname
            };
        });
        if (!/^\/assets\/social\/[a-z0-9-]+\.jpg$/.test(info.file)) throw Error(path);
        await page.evaluate(({title, pool, times, subtitle}) => {
            document.querySelector('h1').textContent = title;
            document.querySelector('.product span').textContent = pool ? pool + '  ·  700 очков' : '';
            const caption = document.querySelector('.card p');
            if (pool) {
                caption.replaceChildren();
                for (const [i, label] of ['Мужчины','Женщины'].entries()) {
                    const value = document.createElement('b');
                    value.textContent = times[i];
                    caption.append(label, value);
                }
            } else caption.textContent = subtitle;
        }, {...info, subtitle: subtitles[path]});
        await capture('.' + info.file, {quality: 90});
    }
    await source.close();
} finally { await browser.close(); }
