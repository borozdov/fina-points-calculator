// Готовый первый кадр совпадает с начальным состоянием калькулятора до загрузки модулей.
import { readFile, writeFile } from 'node:fs/promises';
import { BT, STYLE_ORDER, STYLE_RU, BASE_TIMES } from '../js/data/constants.js';
import { Calculator } from '../js/core/Calculator.js';
import { tablePath } from '../js/core/Swim.js';
import { fmt, parseEventInfo } from '../js/helpers/utils.js';

export async function renderHome() {
    const file = new URL('../index.html', import.meta.url);
    let html = await readFile(file, 'utf8');
    function fill(id, value) {
        const pattern = new RegExp(`(<(div|span|select) [^>]*id="${id}"[^>]*>)[\\s\\S]*?(</\\2>)`);
        if (!pattern.test(html)) throw Error('Нет блока #' + id);
        html = html.replace(pattern, (_, start, tag, end) => start + value + end);
    }
    const eventKeys = Object.keys(BT.SCM.Men).filter(k => parseEventInfo(k).style === 'Freestyle');
    const base = BT.SCM.Men[eventKeys[0]];
    function choices(name, keys, text) {
        return keys.map((key, i) => `<label><input type="radio" name="${name}" value="${key}"${i ? '' : ' checked'}><span>${text(key)}</span></label>`).join('');
    }
    const options = (keys, text) => keys.map(key => `<option value="${key}">${text(key)}</option>`).join('');
    fill('style-grid', choices('style', STYLE_ORDER, style => STYLE_RU[style]));
    fill('style-select', options(STYLE_ORDER, style => STYLE_RU[style]));
    fill('event-grid', choices('eventKey', eventKeys, key => parseEventInfo(key).dist));
    fill('event-select', options(eventKeys, key => parseEventInfo(key).label));
    fill('edition', 'World Aquatics · ' + BASE_TIMES.SCM.edition);
    fill('metric', fmt(base));
    fill('targets', [500, 700, 900].map(p =>
        `<button type="button"><span>${p} очков</span><strong>${fmt(Calculator.calcTime(base, p))}</strong><svg aria-hidden="true"><use href="/assets/img/icons.svg#chevron"/></svg></button>`).join(''));
    html = html.replace(/(class="quiet table-link" href=")[^"]+"/, `$1${tablePath('SCM', eventKeys[0])}"`);
    await writeFile(file, html);
}
