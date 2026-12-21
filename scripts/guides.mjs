import { BT } from '../js/data/constants.js';
import { Calculator } from '../js/core/Calculator.js';
import { GENDERS, POOLS, tablePath } from '../js/core/Swim.js';
import { eventName, fmt } from '../js/helpers/utils.js';

export async function guides({ page, table, calcLink, world, dates }) {
    const sprint = '50m Freestyle';
    const hundred = '100m Freestyle';
    const base = BT.SCM.Men[sprint];
    const seconds = n => n.toFixed(2).replace('.', ',');
    const target = Calculator.calcTime(base, 400);
    const points = time => Calculator.calcPts(base, time);
    const next = Number((target + .01).toFixed(2));
    const example = t => calcLink('SCM', 'Men', sprint, 'time', t, seconds(t) + ' с');
    await page('/kak-rasschitat-ochki-fina/', 'Как рассчитать очки ФИНА в плавании',
        'Формула очков FINA по времени заплыва и обратный расчёт. Разбери пример на 50 м вольным стилем и узнай, почему одна сотая может изменить результат.',
        `<p>Чтобы узнать очки FINA, раздели базовое время на время заплыва, возведи ответ в куб и умножь на 1000. Оставь целую часть результата.</p>
        <p><code>P = 1000 × (B / T)³</code></p>
        <p>Оба времени нужны в секундах. <b>B</b> — <a href="/bazovye-vremena/">базовое время</a> для пола, дистанции, стиля и длины бассейна. <b>T</b> — время из протокола. Например, 1:05.32 — это 65,32 секунды.</p>
        <h2>Сколько очков даёт результат на 50 м</h2>
        <p>Мужчина проплыл 50 м вольным стилем за ${example(target)} в 25-метровом бассейне. База в этой дисциплине составляет ${seconds(base)} с.</p>
        <p><code>1000 × (${seconds(base)} / ${seconds(target)})³</code></p>
        <p>Получается примерно ${(1000 * (base / target) ** 3).toFixed(3).replace('.', ',')}. В протокол пойдёт <b>${points(target)} очк.</b> За ${example(next)} пловец получит уже ${points(next)} очк. Дробную часть отбрасывают даже тогда, когда она близка к единице.</p>
        <div class="links"><a href="${tablePath('SCM', sprint)}">Таблица для 50 м вольным стилем</a><a href="/">Рассчитать свой заплыв</a></div>
        <h2>Как найти время по очкам</h2>
        <p>Раздели 1000 на цель, извлеки кубический корень и умножь на базовое время. Затем проверь ближайшие сотые прямым расчётом. Самое медленное время, которое даёт нужное число очков или больше, и есть твоя граница.</p>
        <p>Например, на 700 очков в том же заплыве нужно проплыть за ${example(Calculator.calcTime(base, 700))} или быстрее. Иногда одна сотая меняет результат сразу на несколько баллов. Тогда калькулятор покажет фактические очки рядом со временем.</p>
        <h2>Почему в протоколе может быть другая цифра</h2>
        <p>Сверь пол, дистанцию, стиль, длину бассейна и период действия базы. На короткой и длинной воде разные таблицы. Для прошлогоднего старта проверь редакцию, действовавшую в день соревнований.</p>
        <p>Очки World Aquatics помогают сравнить заплывы на разных дистанциях. Чтобы проверить разряд, сравни своё время с <a href="/ochki-i-razryady/">нормативом ЕВСК</a>.</p>
        <p class="note"><a href="${world}">Методика World Aquatics</a> · ${dates('SCM')}</p>`,
        { title: 'Как рассчитать очки ФИНА — формула и примеры в плавании', label: 'Формула и примеры' });

    const common = Object.keys(BT.LCM.Men).filter(key => BT.SCM.Men[key]);
    const comparisons = Object.entries(GENDERS).map(([gender, label]) => {
        const rows = common.map(key => [eventName(key), ...Object.keys(POOLS).map(pool =>
            calcLink(pool, gender, key, 'points', 700, fmt(Calculator.calcTime(BT[pool][gender][key], 700))))]);
        return `<h2>${label} · 700 очков FINA</h2>
        ${table(label + ' · время на 700 очков', ['Дистанция', 'Бассейн 25 м', 'Бассейн 50 м'], rows)}`;
    });
    const samplePoints = Calculator.calcPts(BT.SCM.Men[hundred], 60);
    const longTime = Calculator.calcTime(BT.LCM.Men[hundred], samplePoints);
    await page('/perevod-vremeni/', 'Перевод времени между бассейнами 25 и 50 м',
        'Сравни результаты в плавании на короткой и длинной воде. Введи время заплыва в бассейне 25 или 50 м и узнай ориентир для другого бассейна по очкам FINA.',
        `<p>Сравни время по очкам FINA.</p>
        <form id="course-compare" class="compare">
            <label>Бассейн<select name="course"><option value="SCM">25 м</option><option value="LCM">50 м</option></select></label>
            <label>Пол<select name="gender"><option value="Men">Мужчины</option><option value="Women">Женщины</option></select></label>
            <label>Дистанция<select name="eventKey">${common.map(key => `<option value="${key}"${key === hundred ? ' selected' : ''}>${eventName(key)}</option>`).join('')}</select></label>
            <label>Время заплыва<input type="text" name="swimTime" inputmode="decimal" enterkeyhint="done" value="1:00.00" placeholder="1:00.00"></label>
            <output id="equivalent" aria-live="polite">50 м · ${fmt(longTime)} · ${samplePoints} очк.</output>
            <a id="compare-result" href="/">Открыть в калькуляторе</a>
        </form>
        <h2>Пример на 100 м вольным стилем</h2>
        <p>Мужчина проплыл 100 м за минуту в бассейне 25 м. При базе ${seconds(BT.SCM.Men[hundred])} с это ${samplePoints} очк. FINA. В бассейне 50 м база составляет ${seconds(BT.LCM.Men[hundred])} с. Чтобы набрать не меньше ${samplePoints} очк., нужно уложиться в ${fmt(longTime)}.</p>
        <p>Этот расчёт даёт ориентир по очкам. Реальное время зависит в том числе от поворотов и выхода после отталкивания. В таблицах ниже можно сравнить 17 дистанций на одной цели. Нажми на время для расчёта темпа и разряда.</p>
        ${comparisons.join('\n')}
        <h2>Почему нет 100 м комплексом</h2>
        <p>Для 100 м комплексным плаванием есть только <a href="${tablePath('SCM', '100m Medley')}">таблица для бассейна 25 м</a>. Сравнение по очкам возможно, только если у дистанции есть обе базы.</p>
        <p class="note"><a href="/bazovye-vremena/">Базовые времена World Aquatics</a><br>${dates('SCM')}<br>${dates('LCM')}</p>`,
        { title: 'Перевод времени в плавании из 25 м в 50 м и обратно по FINA', label: 'Сравнение бассейнов' });

    const score = Calculator.calcPts(BT.SCM.Men[hundred], 50.12);
    await page('/excel/', 'Калькулятор очков FINA в Excel',
        'Скачай бесплатный калькулятор ФИНА для Excel. Посчитай очки по времени заплыва и проверь разряды сразу у нескольких пловцов. До 500 результатов в одном файле.',
        `<p>В книге есть калькулятор для одного заплыва и протокол на 500 результатов. Можно заполнить файл на соревнованиях без интернета. Расчёт выполняется прямо в Excel.</p>
        <a class="btn primary" href="/excel/fina-points-calculator.xlsx" download>Скачать калькулятор .xlsx</a>
        <h2>Один заплыв</h2>
        <p>На листе «Калькулятор» выбери бассейн, пол и дистанцию. Впиши минуты, секунды и сотые в отдельные ячейки. Для 50,12 секунды введи по порядку 0, 50 и 12.</p>
        <p>В примере в файле мужчина плывёт 100 м вольным стилем в бассейне 25 м. В ячейке B14 получится ${calcLink('SCM', 'Men', hundred, 'time', 50.12, score + ' очк. FINA')}. Под очками видны разряд по времени и следующий норматив.</p>
        <h2>Протокол для команды</h2>
        <ol>
            <li>Открой «Протокол» и замени две строки примеров своими результатами.</li>
            <li>Заполняй только первые пять столбцов. Для каждого пловца укажи имя, бассейн, пол, дистанцию и время.</li>
            <li>В столбце E пиши время как <code>50.12</code> или <code>2:21.40</code>. Правые столбцы с формулами покажут очки, разряд и следующий норматив.</li>
        </ol>
        <h2>Для какого сезона подходит файл</h2>
        <p>В книге сохранены базовые времена World Aquatics и нормативы ЕВСК 2026–2029. При смене базы скачай обновлённый файл. Для подбора времени по очкам используй <a href="/">онлайн-калькулятор</a>.</p>
        <p class="note">${dates('SCM')}<br>${dates('LCM')}</p>`,
        { title: 'Калькулятор очков ФИНА в Excel — скачать протокол заплывов', label: 'Excel' });
}
