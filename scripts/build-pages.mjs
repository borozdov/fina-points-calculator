// 35 дисциплин и 3 справочника. Все адреса общие с калькулятором.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_TIMES, BT, RANKS } from '../js/data/constants.js';
import { Calculator } from '../js/core/Calculator.js';
import { tablePath, GENDERS, POOLS } from '../js/core/Swim.js';
import { fmt, eventName, resultQuery } from '../js/helpers/utils.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'https://fina.borozdov.ru';
const paths = [];
const events = pool => Object.keys(BT[pool].Men);
const pools = Object.keys(POOLS);
const genders = Object.keys(GENDERS);
const dates = pool => {
    const { edition, from, to } = BASE_TIMES[pool];
    const ru = date => date.split('-').reverse().join('.');
    return `${edition} · ${ru(from)} — ${ru(to)}`;
};
const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

async function page(path, heading, description, body, detail = false) {
    const crumbs = [['Калькулятор', '/']];
    if (detail) crumbs.push(['Таблицы очков', '/tablica-ochkov/']);
    crumbs.push([heading, path]);
    const breadcrumb = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map(([name, href], index) => ({
            '@type': 'ListItem', position: index + 1, name, item: origin + href
        }))
    };
    const title = escape(heading + ' | FINA Points');
    const html = `<!DOCTYPE html>
<html lang="ru" data-theme="obsidian">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>${title}</title>
    <meta name="description" content="${escape(description)}">
    <link rel="canonical" href="${origin}${path}">
    <meta property="og:type" content="article">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${escape(description)}">
    <meta property="og:url" content="${origin}${path}">
    <meta property="og:image" content="${origin}/assets/img/og-card.png">
    <meta property="og:locale" content="ru_RU">
    <meta name="theme-color" id="meta-theme-color" content="#0d0d0d">
    <meta name="format-detection" content="telephone=no">
    <link rel="icon" href="/favicon.ico" sizes="32x32">
    <link rel="icon" href="/assets/img/icon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
    <script src="/js/theme.js"></script>
    <link rel="preload" href="/assets/fonts/BorozdovDisplay-Medium.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/assets/fonts/jetbrains-mono-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="/css/fonts.css">
    <link rel="stylesheet" href="/css/tokens.css">
    <link rel="stylesheet" href="/css/style.css">
    <link rel="stylesheet" href="/css/pages.css">
    <script type="application/ld+json">${JSON.stringify(breadcrumb)}</script>
    <script type="module" src="/js/pages.js"></script>
</head>
<body>
    <header class="top">
        <div class="wrap bar">
            <a class="product" href="/" aria-label="FINA Points, главная"><img width="36" height="36" src="/assets/img/icon.svg" alt="">FINA Points</a>
            <nav aria-label="Приложение">
                <a class="back" href="/"><svg aria-hidden="true"><use href="/assets/img/icons.svg#back"/></svg>Калькулятор</a>
                <button class="icon-btn" type="button" id="theme-toggle" aria-label="Переключить тему"><svg class="when-dark" aria-hidden="true"><use href="/assets/img/icons.svg#sun"/></svg><svg class="when-light" aria-hidden="true"><use href="/assets/img/icons.svg#moon"/></svg></button>
            </nav>
        </div>
    </header>
    <main class="wrap article">
        <nav class="crumbs" aria-label="Навигация">
            ${crumbs.slice(0, -1).map(([label, href]) => `<a href="${href}">${label}</a> /`).join(' ')}
            <span aria-current="page">${detail ? 'Дистанция' : escape(heading)}</span>
        </nav>
        <h1>${escape(heading)}</h1>
        ${body}
    </main>
    <footer class="wrap footer">
        <a id="author-exit" href="https://borozdov.ru/?utm_source=fina.borozdov.ru&amp;utm_medium=referral&amp;utm_campaign=pages" rel="author" aria-label="Сделал Никита Бороздов, мастер спорта по плаванию">
            <span class="signature"></span>
        </a>
        <nav aria-label="Справочные материалы">
            <a href="/bazovye-vremena/">Базовые времена</a>
            <a href="/ochki-i-razryady/">Очки и разряды</a>
            <a href="/excel/fina-points-calculator.xlsx" id="excel" download><svg aria-hidden="true"><use href="/assets/img/icons.svg#download"/></svg> Excel</a>
        </nav>
    </footer>
</body>
</html>
`;
    await mkdir(join(root, path), { recursive: true });
    await writeFile(join(root, path, 'index.html'), html);
    paths.push(path);
}

function table(title, headers, rows) {
    return `<div class="scroll" role="region" aria-label="${escape(title)}" tabindex="0">
            <table>
                <thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
                <tbody>
${rows.map(cells => `                    <tr><th scope="row">${cells[0]}</th>${cells.slice(1).map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('\n')}
                </tbody>
            </table>
        </div>`;
}

function calcLink(pool, gender, eventKey, mode, value, text) {
    const query = resultQuery({pool, gender, eventKey, mode, value});
    const label = `Открыть расчёт · ${GENDERS[gender]} · ${text}`;
    return `<a href="/?${escape(query)}" aria-label="${label}">${text}</a>`;
}

function eventLink(pool, key) {
    return `<a href="${tablePath(pool, key)}">${eventName(key)}</a>`;
}

const hub = pools.map(pool => `<section>
            <h2>Бассейн ${POOLS[pool]} м</h2>
            <ul class="event-links">
${events(pool).map(key => `                <li>${eventLink(pool, key)}</li>`).join('\n')}
            </ul>
        </section>`).join('\n');
await page('/tablica-ochkov/', 'Таблицы очков FINA',
    'Целевое время на 400–1000 очков FINA для мужчин и женщин, бассейны 25 и 50 м.',
    `<p>Выбери дистанцию, чтобы посмотреть время на 400–1000 очков у мужчин и женщин.</p>
        <div class="links"><a href="/bazovye-vremena/">Базовые времена</a><a href="/ochki-i-razryady/">Очки и разряды</a></div>
        <input type="search" id="filter" aria-label="Найти дистанцию" placeholder="Стиль или дистанция, например 100 брасс" hidden>
        <p id="no-match" role="status" hidden>Нет такой дистанции. Попробуй другой стиль или метраж.</p>
        <div class="catalog">${hub}</div>`);

const bases = pools.map(pool => {
    const rows = events(pool).map(key => [eventLink(pool, key),
        ...genders.map(gender => calcLink(pool, gender, key, 'time', BT[pool][gender][key], fmt(BT[pool][gender][key])))]);
    return `<h2>Бассейн ${POOLS[pool]} м</h2><p class="note">${dates(pool)}</p>
        ${table(dates(pool), ['Дистанция', ...Object.values(GENDERS)], rows)}`;
});
await page('/bazovye-vremena/', 'Базовые времена FINA',
    'Базовые времена World Aquatics для всех 70 вариантов расчёта в бассейнах 25 и 50 м.',
    `<p>Базовое время даёт ровно 1000 очков. Его фиксируют по утверждённому мировому рекорду на дату отсечения для каждого бассейна.</p>
        <p>Формула World Aquatics <code>P = 1000 × (B / T)³</code> использует базовое время B и результат заплыва T. Дробную часть очков отбрасывают.</p>
        <div class="links"><a href="${BASE_TIMES.source}" rel="noopener">Официальный PDF</a><a href="/tablica-ochkov/">Таблицы очков</a></div>
        ${bases.join('\n')}`);

const ranks = pools.flatMap(pool => genders.map(gender => {
    const title = `${GENDERS[gender]} · ${POOLS[pool]} м`;
    const rows = events(pool).map(key => [eventLink(pool, key),
        ...Calculator.getStandards(pool, gender, key).map(([, time]) =>
            calcLink(pool, gender, key, 'time', time, Calculator.calcPts(BT[pool][gender][key], time)))]);
    return `<h2>${title}</h2>${table(title, ['Дистанция', ...RANKS], rows)}`;
}));
await page('/ochki-i-razryady/', 'Очки FINA и разряды',
    'Сколько очков FINA дают нормативы ЕВСК на каждой дистанции у мужчин и женщин.',
    `<p>Очки рассчитаны по времени каждого норматива ЕВСК. Нажми на число, чтобы открыть заплыв в калькуляторе.</p>
        <p>Здесь показан только уровень по времени. При присвоении разряда также учитывают возраст и условия соревнований по <a href="https://russwimming.ru/documents/players/evsk/">ЕВСК 2026–2029</a>.</p>
        <div class="links"><a href="https://razryad.borozdov.ru/">Нормативы по времени</a><a href="/tablica-ochkov/">Таблицы очков</a></div>
        ${ranks.join('\n')}`);

for (const pool of pools) {
    for (const key of events(pool)) {
        const heading = `${eventName(key)} · бассейн ${POOLS[pool]} м`;
        const rows = [400, 500, 600, 700, 800, 900, 1000].map(points => [
            points, ...genders.map(gender => calcLink(pool, gender, key, 'points', points,
                fmt(Calculator.calcTime(BT[pool][gender][key], points))))
        ]);
        const other = pool === 'SCM' ? 'LCM' : 'SCM';
        const counterpart = BT[other].Men[key]
            ? `<a href="${tablePath(other, key)}">Бассейн ${POOLS[other]} м</a>` : '';
        await page(tablePath(pool, key), heading, `Время на 400–1000 очков FINA. ${heading}. ${dates(pool)}.`,
            `<p>Время, которое даёт не меньше указанных очков FINA. Нажми на результат, чтобы посмотреть разряд и темп.</p>
        <p class="note">${dates(pool)}</p>
        ${table(heading, ['Очки', ...Object.values(GENDERS)], rows)}
        <div class="links">${counterpart}<a href="/tablica-ochkov/">Все дистанции</a><a href="/ochki-i-razryady/">Очки и разряды</a></div>`, true);
    }
}

// Обычная пересборка не меняет дату последней редакции содержимого.
const urls = ['/', ...paths].map(path => `    <url><loc>${origin}${path}</loc></url>`).join('\n');
await writeFile(join(root, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
await writeFile(join(root, 'js/table-paths.js'), `// Генерирует scripts/build-pages.mjs\nconst TABLE_PATHS = ${JSON.stringify(paths, null, 4)};\n`);
console.log('Собрано страниц: ' + paths.length);
