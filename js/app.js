import { BASE_TIMES, BT, STYLE_ORDER, STYLE_RU } from './data/constants.js';
import { Calculator } from './core/Calculator.js';
import { calculate, POOLS, RANKS, splits, tablePath } from './core/Swim.js';
import { fmt, parseT, parseEventInfo, parsePoints, resultFromQuery, validResult } from './helpers/utils.js';
import { trackGoal } from './helpers/analytics.js';
import { initFavorites, syncFavorite } from './ui/Favorites.js';
import { showSharing } from './ui/Share.js';
import { initPWA } from './ui/PWAInstall.js';
import { icon, toast } from './ui/common.js';

const $ = id => document.getElementById(id);
const form = $('form');
const fields = [$('t-m'), $('t-s'), $('t-h')];
const quick = $('t-quick');
const target = $('p-in');
const defaults = {pool: 'SCM', gender: 'Men', eventKey: '50m Freestyle', mode: 'time'};
let state = { ...defaults };
let result = null;
let parts = false;
const tracked = new Set();
const timeMode = () => state.mode === 'time';
const activeInputs = () => timeMode() ? (parts ? fields : [quick]) : [target];

function radio(name, value, label) {
    const wrapper = document.createElement('label');
    const input = document.createElement('input');
    Object.assign(input, { type: 'radio', name, value });
    const text = document.createElement('span');
    text.textContent = label;
    wrapper.append(input, text);
    return wrapper;
}

$('style-grid').replaceChildren(...STYLE_ORDER.map(key => radio('style', key, STYLE_RU[key])));

function selectEvent(style, dist) {
    const available = Object.keys(BT[state.pool][state.gender]).filter(key => parseEventInfo(key).style === style);
    const preferred = dist + 'm ' + style;
    state.eventKey = available.includes(preferred) ? preferred : available[0];
    const grid = $('event-grid');
    // Сохраняем фокус стрелок, пока набор дистанций не изменился.
    if (grid.dataset.keys !== available.join()) {
        grid.dataset.keys = available.join();
        grid.replaceChildren(...available.map(key => radio('eventKey', key, parseEventInfo(key).dist)));
    }
    form.elements.style.value = style;
    form.elements.eventKey.value = state.eventKey;
    const path = tablePath(state.pool, state.eventKey);
    document.querySelectorAll('.table-link').forEach(a => { a.href = path; });
    const edition = BASE_TIMES[state.pool];
    const today = new Date().toISOString().slice(0, 10);
    const outdated = today < edition.from || today > edition.to;
    $('edition').textContent = outdated
        ? 'Внимание! ' + edition.edition + ' вне срока действия. Проверь новые базовые времена.'
        : 'World Aquatics · ' + edition.edition;
    $('edition').classList.toggle('outdated', outdated);

    const base = Calculator.getBase(state.pool, state.gender, state.eventKey);
    $('targets').replaceChildren(...[500, 700, 900].map(points => {
        const time = Calculator.calcTime(base, points);
        const button = document.createElement('button');
        button.type = 'button';
        const name = document.createElement('span');
        name.textContent = points + ' очков';
        const value = document.createElement('strong');
        value.textContent = fmt(time);
        button.append(name, value, icon('chevron'));
        button.onclick = () => {
            if (timeMode()) setTime(time);
            else target.value = points;
            render(true);
            $('score').focus({ preventScroll: true });
        };
        return button;
    }));
}

function setTime(seconds) {
    const text = fmt(seconds);
    quick.value = text;
    const [whole, hundredths] = text.split('.');
    const clock = whole.split(':');
    fields[0].value = clock.length === 2 ? clock[0] : '';
    fields[1].value = clock.at(-1);
    fields[2].value = hundredths;
}

function fieldTime() {
    if (!parts) return parseT(quick.value);
    const [m, s, h] = fields.map(f => f.value.trim() || '0');
    if (!/^\d{1,3}$/.test(m) || !/^[0-5]?\d$/.test(s) || !/^\d{1,2}$/.test(h)) return NaN;
    return (+m * 6000 + +s * 100 + +h) / 100;
}

function setMode() {
    $('f-time').hidden = !timeMode();
    $('f-pts').hidden = timeMode();
    $('quick-field').hidden = parts;
    $('parts').hidden = !parts;
    $('change-input').textContent = parts ? 'Одной строкой' : 'По частям';
    $('hint').textContent = !timeMode() ? 'От 1 до 9999 очков' :
        parts ? 'Минуты, секунды и сотые' : 'Например, 1:05.32, 65,32 или 10532';
}

function render(userAction = false) {
    const inputs = activeInputs();
    const filled = inputs.some(input => input.value.trim());
    const value = timeMode() ? fieldTime() : parsePoints(target.value);
    result = calculate({ ...state, value });
    const invalid = filled && !result;
    $('error').textContent = !invalid ? '' : !timeMode() ? 'Введи целое число от 1 до 9999' :
        parts ? 'Проверь время. Секунды от 0 до 59, сотые от 0 до 99' : 'Проверь время. Например, 27.35 или 1:02.15';
    $('hint').hidden = invalid;
    for (const field of inputs) field.setAttribute('aria-invalid', String(invalid));
    document.querySelectorAll('.clear-input').forEach(button => { button.hidden = !filled; });
    $('reset').hidden = ![quick, target, ...fields].some(input => input.value) &&
        Object.keys(defaults).every(key => state[key] === defaults[key]);
    $('result').hidden = !result;
    $('guide').hidden = !!result;
    $('event-table').hidden = !result;
    $('score').classList.toggle('has-result', !!result);
    syncFavorite(result);

    if (!result) {
        const base = Calculator.getBase(state.pool, state.gender, state.eventKey);
        metric('Базовое время', fmt(base), '1 000 очков FINA');
        $('announce').textContent = '';
        return;
    }

    if (userAction && !tracked.has(state.mode)) {
        tracked.add(state.mode);
        trackGoal(timeMode() ? 'calc_time_to_points' : 'calc_points_to_time');
    }
    const { timeStr, ptsStr, rank, next, time, pace } = result;
    metric(timeMode() ? 'Очки FINA' : 'Время для цели', timeMode() ? ptsStr : timeStr,
        timeMode() ? 'Время ' + timeStr : 'Результат · ' + ptsStr + ' очк.');
    $('rank').textContent = RANKS[rank] || 'Без разряда';
    $('next-row').hidden = !next;
    if (next) {
        const goal = RANKS[next.rank].replace('разряд', 'разряда').replace('юношеский', 'юн.');
        $('next-label').textContent = 'До ' + goal + ' · ' + fmt(next.time);
        $('next-value').textContent = '−' + fmt(time - next.time) + (time - next.time < 60 ? ' с' : '');
    }
    $('pace').textContent = pace;
    $('announce').textContent = timeStr + ', ' + ptsStr + ' очков. ' + $('rank').textContent +
        (next ? '. До ' + next.rank + ' осталось ' + fmt(time - next.time) : '');
}

function metric(label, value, note) {
    $('metric-label').textContent = label;
    $('metric').textContent = value;
    $('metric').dataset.size = value.length >= 8 ? 'long' : value.length >= 6 ? 'medium' : 'short';
    $('metric-note').textContent = note;
}

function load(raw) {
    state = {pool: raw.pool, gender: raw.gender, eventKey: raw.eventKey, mode: raw.mode};
    for (const key of ['pool','gender','mode']) form.elements[key].value = state[key];
    const {style, dist} = parseEventInfo(state.eventKey);
    selectEvent(style, dist);
    if (raw.value) {
        if (timeMode()) setTime(raw.value);
        else target.value = raw.value;
    }
    setMode();
    render();
}

const goals = {pool: 'select_pool', gender: 'select_gender', mode: 'switch_mode', style: 'select_style', eventKey: 'select_event'};
form.addEventListener('change', ({target: input}) => {
    if (input.type !== 'radio') return;
    const {name, value} = input;
    trackGoal(goals[name], { [name === 'eventKey' ? 'event' : name]: value });
    if (name !== 'style') state[name] = value;
    if (name === 'mode') setMode();
    else selectEvent(form.elements.style.value, parseEventInfo(state.eventKey).dist);
    render(true);
});

form.addEventListener('input', ({target: input}) => {
    if (input.type === 'radio') return;
    const i = fields.indexOf(input);
    if ((i === 0 || i === 1) && /^\d\d$/.test(input.value)) {
        fields[i + 1].focus();
        fields[i + 1].select();
    }
    if (input === quick && !input.value) clear(fields);
    if (i >= 0 && fields.every(f => !f.value)) quick.value = '';
    render(true);
});
form.addEventListener('focusin', event => {
    if (event.target.type === 'text' && matchMedia('(max-width: 900px)').matches) {
        // Сохраняем в поле зрения и ввод, и табло при открытой клавиатуре.
        setTimeout(() => {
            if (document.activeElement !== event.target) return;
            const height = window.visualViewport?.height || innerHeight;
            const top = event.target.getBoundingClientRect().top;
            if (top > height - 244) window.scrollBy(0, top - Math.max(36, height - 244));
        }, 280);
    }
});
form.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target === activeInputs().at(-1)) {
        event.preventDefault();
        if (result) event.target.blur();
    }
});
form.addEventListener('submit', event => {
    event.preventDefault();
    if (result) document.activeElement.blur();
});
fields.forEach((input, i) => input.addEventListener('keydown', event => {
    if (event.key === 'Backspace' && !input.value && i) {
        event.preventDefault();
        fields[i - 1].focus();
        fields[i - 1].select();
    } else if (event.key === 'Enter' && i < 2) {
        event.preventDefault();
        fields[i + 1].focus();
        fields[i + 1].select();
    }
}));

$('change-input').onclick = () => {
    const time = fieldTime();
    if (activeInputs().some(f => f.value.trim()) && !(time > 0)) {
        activeInputs()[0].focus();
        return;
    }
    if (time > 0) setTime(time);
    else clear([quick, ...fields]);
    parts = !parts;
    setMode();
    render();
    activeInputs()[0].focus();
};
function clear(inputs) {
    inputs.forEach(f => { f.value = ''; });
}
document.querySelectorAll('.clear-input').forEach(button => {
    button.onclick = () => {
        clear(timeMode() ? [quick, ...fields] : [target]);
        render();
        activeInputs()[0].focus();
    };
});
$('reset').onclick = () => {
    clear([quick, target, ...fields]);
    parts = false;
    load(defaults);
    if (location.search) history.replaceState(null, '', '/');
    entryUrl = location.href;
    keepDraft();
};
$('help').onclick = () => $('guide-dialog').showModal();
$('share').onclick = () => { if (result) showSharing(result); };

$('pace-label').onclick = () => {
    const {time, distance, timeStr} = result;
    $('splits-summary').textContent = distance + ' м за ' + timeStr + ' в ровном темпе';
    const steps = [25, 50, 100].filter(step => step >= POOLS[state.pool] && step <= distance);
    const show = step => {
        $('steps').querySelectorAll('button').forEach(button => {
            button.setAttribute('aria-pressed', String(+button.value === step));
        });
        $('splits-list').replaceChildren(...splits(time, distance, step).map(({metres, lap, elapsed}) => {
            const row = document.createElement('tr');
            for (const value of [metres, fmt(lap), fmt(elapsed)]) row.insertCell().textContent = value;
            return row;
        }));
    };
    $('steps').replaceChildren(...steps.map(step => {
        const button = document.createElement('button');
        button.textContent = step + ' м';
        button.value = step;
        button.onclick = () => show(step);
        return button;
    }));
    show(steps[0]);
    $('splits-dialog').showModal();
};

// В WebView при возврате из справочника страница создаётся заново.
// История хранит именно эту запись, sessionStorage нужен для ссылки «Калькулятор».
const draftFields = [quick, ...fields, target];
let entryUrl = location.href;
function keepDraft() {
    const draft = {state, parts, values: draftFields.map(field => field.value), url: entryUrl};
    try { history.replaceState({draft}, ''); } catch { /* Ограничения браузера. */ }
    try { sessionStorage.setItem('fina_return', JSON.stringify(draft)); } catch { /* Приватный режим. */ }
}
function getDraft() {
    let draft = history.state?.draft;
    try {
        const last = JSON.parse(sessionStorage.getItem('fina_return'));
        const from = document.referrer && new URL(document.referrer);
        const reloaded = performance.getEntriesByType('navigation')[0]?.type === 'reload';
        const returning = !location.search && from?.origin === location.origin && from.pathname !== '/';
        if ((reloaded && last?.url === entryUrl) || (!draft && returning)) draft = last;
    } catch { /* Обычный прямой вход или хранилище недоступно. */ }
    if (!validResult({...draft?.state, value: 1}) || !Array.isArray(draft.values) ||
        draft.values.length !== draftFields.length || !draft.values.every(v => typeof v === 'string')) return null;
    return draft;
}
window.addEventListener('pagehide', () => {
    if (entryUrl === location.href) keepDraft();
});

initFavorites(load);
const draft = getDraft();
const shared = resultFromQuery(location.search);
const params = new URLSearchParams(location.search);
if (draft) {
    parts = draft.parts === true;
    draftFields.forEach((field, i) => { field.value = draft.values[i]; });
    load(draft.state);
} else if (shared) {
    load(shared);
    trackGoal('open_shared_result');
} else {
    load({ ...defaults, mode: params.get('mode') === 'points' ? 'points' : 'time' });
    if (params.has('t') || params.has('p')) toast('Ссылка некорректна. Проверь дистанцию и результат');
}
initPWA(keepDraft);
