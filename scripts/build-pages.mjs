// Адреса справочников едины для ссылок, карты сайта и кэша приложения.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_TIMES, BT, RANKS, STD_MAP } from '../js/data/constants.js';
import { Calculator } from '../js/core/Calculator.js';
import { tablePath, GENDERS, POOLS } from '../js/core/Swim.js';
import { fmt, eventName, parseEventInfo, resultQuery } from '../js/helpers/utils.js';
import { renderHome } from './render-home.mjs';
import { guides } from './guides.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'https://fina.borozdov.ru';
const paths = [];
const world = 'https://www.worldaquatics.com/swimming/points';
const evsk = 'https://russwimming.ru/documents/players/evsk/';
const author = { '@type': 'Person', name: 'Никита Бороздов', url: 'https://borozdov.ru/' };
const siteName = 'FINA Points';
// Дата содержательной правки, а не последней сборки.
const revised = ['2026-12-21', BASE_TIMES.verified].sort().at(-1);
const goals = [400, 500, 600, 700, 800, 900, 1000];
const events = pool => Object.keys(BT[pool].Men);
const pools = Object.keys(POOLS);
const genders = Object.keys(GENDERS);
const dates = pool => {
    const { edition, from, to } = BASE_TIMES[pool];
    const ru = date => date.split('-').reverse().join('.');
    return `${edition} · ${ru(from)} — ${ru(to)}`;
};
const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

async function page(path, heading, description, body, { title = heading + ' | ' + siteName, pool, dataset, label = heading } = {}) {
    const crumbs = [['Калькулятор', '/']];
    if (pool) crumbs.push(['Таблицы очков', '/tablica-ochkov/']);
    crumbs.push([label]);
    const breadcrumb = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map(([name, href], index) => ({
            '@type': 'ListItem', position: index + 1, name, ...(href && { item: origin + href })
        }))
    };
    const schema = [breadcrumb];
    if (dataset) {
        schema.push({
            '@context': 'https://schema.org', '@type': 'Dataset', '@id': origin + path + '#dataset',
            url: origin + path, name: heading, description: dataset.description,
            inLanguage: 'ru', creator: author, isAccessibleForFree: true,
            isBasedOn: dataset.sources, variableMeasured: dataset.fields,
            distribution: { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: origin + dataset.href }
        });
    }
    const image = origin + '/assets/social/' + path.slice(1, -1).replaceAll('/', '-') + '.jpg';
    const alt = escape(pool ? heading + ', бассейн ' + POOLS[pool] + ' м · время на 700 очков FINA' : heading);
    title = escape(title);
    const html = `<!DOCTYPE html>
<html lang="ru" data-theme="obsidian">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>${title}</title>
    <meta name="description" content="${escape(description)}">
    <meta name="author" content="Никита Бороздов">
    <meta name="robots" content="max-image-preview:large">
    <link rel="canonical" href="${origin}${path}">
    <meta property="og:type" content="website">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${escape(description)}">
    <meta property="og:url" content="${origin}${path}">
    <meta property="og:image" content="${image}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${alt}">
    <meta property="og:locale" content="ru_RU">
    <meta property="og:site_name" content="${siteName}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${escape(description)}">
    <meta name="twitter:image" content="${image}">
    <meta name="twitter:image:alt" content="${alt}">
    <meta name="color-scheme" content="dark light">
    <meta name="theme-color" id="meta-theme-color" content="#0d0d0d">
    <meta name="format-detection" content="telephone=no">
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
    <link rel="icon" href="/assets/img/favicon.png" sizes="120x120" type="image/png">
    <link rel="icon" href="/assets/img/icon.svg" sizes="any" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png" sizes="180x180">
    <script src="/js/theme.js"></script>
    <link rel="preload" href="/assets/fonts/BorozdovDisplay-Medium.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/assets/fonts/jetbrains-mono-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="/css/fonts.css">
    <link rel="stylesheet" href="/css/tokens.css">
    <link rel="stylesheet" href="/css/style.css">
    <link rel="stylesheet" href="/css/pages.css">
    ${schema.map(item => `<script type="application/ld+json">${JSON.stringify(item).replaceAll('<', '\\u003c')}</script>`).join('\n    ')}
    <noscript><style>#theme-toggle, #course-compare, #filter { display: none }</style></noscript>
    <script type="module" src="/js/pages.js"></script>
</head>
<body>
    <header class="top">
        <div class="wrap bar">
            <div class="identity">
                <a class="product" href="/" aria-label="FINA Points, главная">FINA Points</a>
                <a class="byline" href="https://borozdov.ru/?utm_source=fina.borozdov.ru&amp;utm_medium=referral&amp;utm_campaign=author_header" target="_blank" rel="author noopener" aria-label="BY BOROZDOV — сайт Никиты Бороздова, откроется в новой вкладке" title="borozdov.ru">BY BOROZDOV</a>
            </div>
            <nav aria-label="Приложение">
                <a class="back" href="/"><svg aria-hidden="true"><use href="/assets/img/icons.svg#back"/></svg>Калькулятор</a>
                <button class="icon-btn" type="button" id="theme-toggle" aria-label="Переключить тему"><svg class="when-dark" aria-hidden="true"><use href="/assets/img/icons.svg#sun"/></svg><svg class="when-light" aria-hidden="true"><use href="/assets/img/icons.svg#moon"/></svg></button>
            </nav>
        </div>
    </header>
    <main class="wrap article">
        <nav class="crumbs" aria-label="Хлебные крошки">
            ${crumbs.slice(0, -1).map(([label, href]) => `<a href="${href}">${escape(label)}</a><span aria-hidden="true">/</span>`).join(' ')}
            <span aria-current="page">${escape(label)}</span>
        </nav>
        <h1>${escape(heading)}${pool ? ` <span class="course">Бассейн ${POOLS[pool]} м</span>` : ''}</h1>
        ${body}
        <nav class="related" aria-label="Справочники и инструменты">
            ${[
                ['/tablica-ochkov/', 'Таблицы очков'], ['/bazovye-vremena/', 'Базовые времена'],
                ['/ochki-i-razryady/', 'Очки и разряды'], ['/kak-rasschitat-ochki-fina/', 'Формула и примеры'],
                ['/perevod-vremeni/', 'Сравнить 25 и 50 м'], ['/excel/', 'Калькулятор в Excel']
            ].filter(([url]) => url !== path).map(([url, text]) => `<a href="${url}">${text}</a>`).join('\n            ')}
        </nav>
    </main>
    <footer class="wrap footer">
        <div class="author-links">
            <a id="author-exit" href="https://borozdov.ru/?utm_source=fina.borozdov.ru&amp;utm_medium=referral&amp;utm_campaign=pages" target="_blank" rel="author noopener" aria-label="Сайт Никиты Бороздова, мастера спорта по плаванию, в новой вкладке">
                <span class="signature"></span>Сайт <svg aria-hidden="true"><use href="/assets/img/icons.svg#external"/></svg>
            </a>
            <a id="blog-exit" href="https://blog.borozdov.ru/?utm_source=fina.borozdov.ru&amp;utm_medium=referral&amp;utm_campaign=pages" target="_blank" rel="noopener" aria-label="Блог Никиты Бороздова в новой вкладке">Блог <svg aria-hidden="true"><use href="/assets/img/icons.svg#external"/></svg></a>
        </div>
        <nav aria-label="Справочные материалы">
            <a href="/">Калькулятор</a>
            <a href="${world}">World Aquatics</a>
            <a href="/excel/fina-points-calculator.xlsx" id="excel" download><svg aria-hidden="true"><use href="/assets/img/icons.svg#download"/></svg> Excel</a>
        </nav>
    </footer>
    <div class="toast" id="toast" role="status" hidden></div>
</body>
</html>
`;
    await mkdir(join(root, path), { recursive: true });
    await writeFile(join(root, path, 'index.html'), html);
    paths.push(path);
}

function table(title, headers, rows, id) {
    const ref = suffix => id ? ` id="${id}${suffix}"` : '';
    return `<div class="scroll" role="region" aria-label="${escape(title)}" tabindex="0">
            <table>
                <caption class="sr-only"${ref('')}>${escape(title)}</caption>
                <thead><tr>${headers.map((h, i) => `<th scope="col"${ref('c' + i)}>${h}</th>`).join('')}</tr></thead>
                <tbody>
${rows.map((cells, i) => `                    <tr><th scope="row"${ref('r' + i)}>${cells[0]}</th>${cells.slice(1).map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('\n')}
                </tbody>
            </table>
        </div>`;
}

function calcLink(pool, gender, eventKey, mode, value, text, context) {
    const query = resultQuery({pool, gender, eventKey, mode, value});
    const label = context
        ? `aria-describedby="${context}"`
        : `aria-label="${text} · ${GENDERS[gender]} · ${eventName(eventKey)}, бассейн ${POOLS[pool]} м · открыть расчёт"`;
    return `<a href="/#swim?${escape(query)}" ${label}>${text}</a>`;
}

function eventLink(pool, key) {
    return `<a href="${tablePath(pool, key)}" aria-label="${eventName(key)}, бассейн ${POOLS[pool]} м">${eventName(key)}</a>`;
}

// Значения в скачиваемых таблицах считаются по тем же сотым, что и в приложении.
async function dataset(name, description, fields, sources, values) {
    const header = ['Бассейн (м)', 'Пол', 'Дистанция (м)', 'Стиль', 'Начало действия базы', 'Конец действия базы', ...fields];
    const rows = [header];
    for (const pool of pools) for (const key of events(pool)) for (const gender of genders) {
        const { dist, style } = parseEventInfo(key);
        const { from, to } = BASE_TIMES[pool];
        const base = BT[pool][gender][key];
        for (const row of values(base, pool, gender, key)) {
            rows.push([POOLS[pool], GENDERS[gender], dist, STD_MAP[style], from, to, ...row]);
        }
    }
    const href = '/excel/' + name + '.csv';
    const csv = rows.map(row => row.map(cell => /[",\n]/.test(cell)
        ? '"' + String(cell).replaceAll('"', '""') + '"' : cell).join(',')).join('\n');
    await writeFile(join(root, href), '\uFEFF' + csv + '\n');
    return { href, description, fields, sources, link: `<a href="${href}" download>Скачать CSV · ${rows.length - 1} строк</a>` };
}

await renderHome();
const targets = await dataset('fina-points',
    'Сколько времени в секундах можно затратить на заплыв, чтобы набрать от 400 до 1000 очков FINA с шагом 100. Включены мужские и женские индивидуальные дистанции в бассейнах 25 и 50 м.',
    ['Цель (очки FINA)', 'Предельное время (с)'], [world, BASE_TIMES.source],
    base => goals.map(p => [p, Calculator.calcTime(base, p).toFixed(2)]));
const baseData = await dataset('base-times',
    'Базовые времена World Aquatics в секундах для 70 индивидуальных заплывов с датами действия таблиц. Каждое базовое время соответствует 1000 очкам FINA.',
    ['Базовое время (с)'], [BASE_TIMES.source], base => [[base.toFixed(2)]]);
const rankData = await dataset('ranks',
    'Время нормативов ЕВСК 2026–2029 в секундах и соответствующие ему очки FINA в 25- и 50-метровых бассейнах. Указаны девять уровней от III юношеского разряда до МСМК для мужчин и женщин.',
    ['Разряд или звание', 'Норматив (с)', 'Очки FINA'], [evsk, world, BASE_TIMES.source],
    (base, pool, gender, key) => Calculator.getStandards(pool, gender, key).map(([rank, t]) =>
        [rank, t.toFixed(2), Calculator.calcPts(base, t)]));

const hub = pools.map(pool => `<section>
            <h2>Бассейн ${POOLS[pool]} м</h2>
            <ul class="event-links">
${events(pool).map(key => `                <li>${eventLink(pool, key)}</li>`).join('\n')}
            </ul>
        </section>`).join('\n');
await page('/tablica-ochkov/', 'Таблицы очков FINA по дистанциям',
    'Узнай, за сколько проплыть дистанцию на 400–1000 очков ФИНА. Таблицы для мужчин и женщин, бассейнов 25 и 50 м. Время на разряд и сравнение результатов.',
    `<p>Выбери дистанцию в своём бассейне. В каждой таблице есть время на 400–1000 очков для мужчин и женщин и нормативы по плаванию.</p>
        <input type="search" id="filter" aria-label="Найти дистанцию" placeholder="Например, 100 м брассом">
        <p id="no-match" role="status" hidden>Нет такой дистанции. Попробуй другой стиль или метраж.</p>
        <div class="catalog">${hub}</div>
        <h2>Как пользоваться таблицей</h2>
        <p>В строке с нужными очками указано самое медленное подходящее время. Если проплывёшь на сотую дольше, баллов уже не хватит. Нажми на время, чтобы посмотреть темп и разницу до следующего разряда.</p>
        <p>Для промежуточной цели, например 650 очков, выбери в <a href="/">калькуляторе</a> режим «Очки → Время». В CSV время указано в секундах, шаг таблицы составляет 100 очков.</p>
        <div class="links">${targets.link}<a href="${world}">Формула World Aquatics</a></div>`,
    { title: 'Таблица очков FINA по плаванию — бассейны 25 и 50 м', label: 'Таблицы очков', dataset: targets });

const bases = pools.map(pool => {
    const rows = events(pool).map(key => [eventLink(pool, key),
        ...genders.map(gender => calcLink(pool, gender, key, 'time', BT[pool][gender][key], fmt(BT[pool][gender][key])))]);
    return `<h2>Бассейн ${POOLS[pool]} м</h2><p class="note">${dates(pool)}</p>
        ${table(dates(pool), ['Дистанция', ...Object.values(GENDERS)], rows)}`;
});
await page('/bazovye-vremena/', 'Базовые времена FINA',
    'Таблица базовых времён World Aquatics на 1000 очков ФИНА. Все 70 результатов в бассейнах 25 и 50 м, сроки действия, официальный PDF и данные в CSV.',
    `<p>Базовое время даёт ровно 1000 очков FINA. World Aquatics берёт утверждённый мировой рекорд на дату отсечения для каждой дистанции. Новый рекорд может появиться до смены таблицы и принести больше 1000 очков.</p>
        <div class="links"><a href="${BASE_TIMES.source}">Официальный PDF</a>${baseData.link}</div>
        ${bases.join('\n')}
        <h2>Когда меняются базовые времена</h2>
        <p>На короткой воде (25 м, SCM) период начинается 1 сентября, на длинной (50 м, LCM) — 1 января. Если балл в старом протоколе отличается от расчёта, сначала сверь бассейн и даты действия таблицы. В CSV для каждой строки указаны обе даты и время в секундах.</p>
        <p>Для 100 м комплексным плаванием есть база только на короткой воде. В 50-метровом бассейне личный комплекс начинается с 200 м.</p>`,
    { title: 'Базовые времена World Aquatics — 1000 очков FINA в плавании', dataset: baseData });

const ranks = pools.flatMap(pool => genders.map(gender => {
    const title = `${GENDERS[gender]} · бассейн ${POOLS[pool]} м`;
    // Скринридер получает описание каждой ссылки из подписи таблицы, строки и столбца.
    const id = gender[0] + POOLS[pool];
    const rows = events(pool).map((key, row) => [eventLink(pool, key),
        ...Calculator.getStandards(pool, gender, key).map(([, time], col) => {
            const context = `${id} ${id}r${row} ${id}c${col + 1}`;
            return calcLink(pool, gender, key, 'time', time, Calculator.calcPts(BT[pool][gender][key], time), context);
        })]);
    return `<h2>${title}</h2>${table(title, ['Дистанция', ...RANKS], rows, id)}`;
}));
const rankPoints = (pool, gender, key, rank) => {
    const [, time] = Calculator.getStandards(pool, gender, key).find(([r]) => r === rank);
    return Calculator.calcPts(BT[pool][gender][key], time);
};
await page('/ochki-i-razryady/', 'Очки FINA и разряды по плаванию',
    'Сколько очков ФИНА дают нормативы КМС, МС и I разряда по плаванию. Сравни все 630 нормативов ЕВСК 2026–2029 у мужчин и женщин в бассейнах 25 и 50 м.',
    `<p>У каждого норматива свой балл. Нажми на число, чтобы узнать время, или на дистанцию, чтобы сверить все разряды.</p>
        <fieldset class="rank-switch">
            <legend class="sr-only">Группа разрядов и званий</legend>
            <div class="options">
                <label><input name="rank" type="radio" value="top" checked><span>МСМК–КМС</span></label>
                <label><input name="rank" type="radio" value="senior"><span>I–III</span></label>
                <label><input name="rank" type="radio" value="junior"><span>Юношеские</span></label>
            </div>
        </fieldset>
        ${ranks.join('\n')}
        <h2>Сколько очков ФИНА нужно на КМС</h2>
        <p>Единого балла для КМС нет. Например, у мужчин в бассейне 25 м норматив КМС на 100 м вольным стилем даёт ${rankPoints('SCM', 'Men', '100m Freestyle', 'КМС')} очк. FINA, а на 100 м брассом — ${rankPoints('SCM', 'Men', '100m Breaststroke', 'КМС')} очк.</p>
        <p>Для присвоения разряда или звания учитывают также возраст и условия соревнований по <a href="${evsk}">ЕВСК 2026–2029</a>.</p>
        <div class="links"><a href="https://razryad.borozdov.ru/">Нормативы по времени</a>${rankData.link}</div>
        <h2>Почему совпадения очков недостаточно</h2>
        <p>Очки округляются вниз до целого. Два разных времени могут дать одинаковый балл, хотя только одно из них укладывается в норматив. Для точного сравнения смотри время с сотыми. В CSV рядом с каждым баллом есть норматив в секундах.</p>
        <p class="note">${dates('SCM')}<br>${dates('LCM')}</p>`,
    { title: 'Очки ФИНА и разряды по плаванию — КМС, МС и нормативы ЕВСК', label: 'Очки и разряды', dataset: rankData });

await guides({ page, table, calcLink, world, dates });

const styles = {
    Freestyle: 'вольным стилем', Backstroke: 'на спине', Breaststroke: 'брассом',
    Butterfly: 'баттерфляем', Medley: 'комплексным плаванием'
};
function timeText(time) {
    return fmt(time).replace('.', ',') + (time < 60 ? ' с' : '');
}
for (const pool of pools) {
    for (const key of events(pool)) {
        const { dist, style } = parseEventInfo(key);
        const race = `${dist} м ${styles[style]}`;
        const course = `бассейн ${POOLS[pool]} м`;
        const heading = `${race} · ${course}`;
        const target = (gender, points) => Calculator.calcTime(BT[pool][gender][key], points);
        const rows = goals.map(points => [
            points, ...genders.map(gender => calcLink(pool, gender, key, 'points', points, fmt(target(gender, points))))
        ]);
        const times = genders.map(gender => new Map(Calculator.getStandards(pool, gender, key)));
        const norms = RANKS.map(rank => [rank, ...genders.map((gender, i) => {
            const time = times[i].get(rank);
            return `${fmt(time)} <small>${Calculator.calcPts(BT[pool][gender][key], time)} очк.</small>`;
        })]);
        const other = pool === 'SCM' ? 'LCM' : 'SCM';
        const alternate = BT[other].Men[key]
            ? `<a href="${tablePath(other, key)}">Бассейн ${POOLS[other]} м</a>` : '';
        const nearby = events(pool).filter(k => k !== key && parseEventInfo(k).style === style);
        const example = `На 700 очков FINA мужчинам нужно уложиться в ${timeText(target('Men', 700))}, женщинам — в ${timeText(target('Women', 700))}.`;
        const description = `${race}, ${course}. На 700 очков у мужчин — ${timeText(target('Men', 700))}, у женщин — ${timeText(target('Women', 700))}. Таблица на 400–1000 очков FINA и нормативы ЕВСК.`;
        await page(tablePath(pool, key), race, description,
            `<p>${example} Нажми на время, чтобы открыть расчёт.</p>
        ${table('Время на 400–1000 очков FINA · ' + heading, ['Очки FINA', ...Object.values(GENDERS)], rows)}
        <div class="links">${alternate}<a href="/tablica-ochkov/">Все дистанции</a><a href="/">Калькулятор очков</a></div>
        <p class="note"><a href="${BASE_TIMES.source}">World Aquatics</a> · ${dates(pool)}</p>
        <h2>Время и очки на разряд</h2>
        <p>Сверяй разряд по времени с точностью до сотой. Для присвоения действуют и другие условия <a href="${evsk}">ЕВСК 2026–2029</a>.</p>
        ${table('Нормативы ЕВСК и очки FINA · ' + heading, ['Уровень', ...Object.values(GENDERS)], norms)}
        <h2>Другие дистанции</h2>
        <div class="links">${nearby.map(k => eventLink(pool, k)).join('')}</div>`,
        { title: `${race}, ${course} — очки FINA и время`, pool, label: `${dist} м · ${STD_MAP[style]} · бассейн ${POOLS[pool]} м` });
    }
}

const urls = ['/', ...paths].map(path => `    <url><loc>${origin}${path}</loc><lastmod>${revised}</lastmod></url>`).join('\n');
await writeFile(join(root, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
await writeFile(join(root, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile(join(root, 'js/table-paths.js'), `// Генерирует scripts/build-pages.mjs\nconst TABLE_PATHS = ${JSON.stringify(paths, null, 4)};\n`);
console.log('Собрано справочных страниц: ' + paths.length);
