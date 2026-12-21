// Переснять витрину установки и OG с теми же шрифтами и знаками, что у приложения.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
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

async function capture(path) {
    await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    await page.screenshot({path});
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
} finally { await browser.close(); }
