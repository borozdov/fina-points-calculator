import { BT, STD_MAP } from '../data/constants.js';

export function parseEventInfo(key) {
    const [, dist, style] = /^(\d+)m (\w+)$/.exec(key) || [];
    return { style, dist, label: dist + ' м' };
}

export function eventName(key) {
    const { dist, style } = parseEventInfo(key);
    return dist + ' м · ' + STD_MAP[style];
}

export function fmt(seconds) {
    if (seconds < 0 || !Number.isFinite(seconds)) return '—';
    // Округление до разбивки переносит 59.999 в следующую минуту.
    const c = Math.round(seconds * 100);
    const m = Math.floor(c / 6000);
    const s = Math.floor(c / 100) % 60;
    return (m ? m + ':' + String(s).padStart(2, '0') : s) + '.' + String(c % 100).padStart(2, '0');
}

export function parseT(value) {
    if (typeof value !== 'string') return NaN;
    const text = value.trim();
    const clock = /^(\d{1,3}):([0-5]?\d)(?:[.,](\d{1,2}))?$/.exec(text);
    if (clock) {
        const [, m, s, h = ''] = clock;
        return (+m * 6000 + +s * 100 + +h.padEnd(2, '0')) / 100;
    }
    if (/^\d{1,5}[.,]\d{1,2}$/.test(text)) {
        const seconds = Number(text.replace(',', '.'));
        return seconds < 60000 ? seconds : NaN;
    }
    if (/^\d{1,2}$/.test(text)) return Number(text);
    // Без разделителей 2735 = 27.35, 10235 = 1:02.35.
    if (!/^\d{3,6}$/.test(text)) return NaN;
    const digits = text.padStart(6, '0');
    if (+digits.slice(2, 4) > 59) return NaN;
    return (+digits.slice(0, 2) * 6000 + +digits.slice(2)) / 100;
}

export function parsePoints(value) {
    const text = String(value).trim();
    return /^\d{1,4}$/.test(text) && +text > 0 ? +text : NaN;
}

const SLUG = { Freestyle: 'free', Backstroke: 'back', Breaststroke: 'breast', Butterfly: 'fly', Medley: 'medley' };

export function validResult(raw) {
    if (!raw || !['SCM', 'LCM'].includes(raw.pool) || !['Men', 'Women'].includes(raw.gender)) return false;
    if (typeof raw.eventKey !== 'string' || !Object.hasOwn(BT[raw.pool][raw.gender], raw.eventKey)) return false;
    const { mode, value } = raw;
    if (!Number.isFinite(value) || value <= 0) return false;
    if (mode === 'points') return Number.isInteger(value) && value <= 9999;
    return mode === 'time' && value < 60000 && Math.abs(Math.round(value * 100) - value * 100) < 1e-7;
}

export function resultQuery(raw) {
    if (!validResult(raw)) return null;
    const { dist, style } = parseEventInfo(raw.eventKey);
    return new URLSearchParams({
        pool: raw.pool.toLowerCase(),
        sex: raw.gender === 'Women' ? 'f' : 'm',
        stroke: SLUG[style],
        d: dist,
        mode: raw.mode,
        [raw.mode === 'time' ? 't' : 'p']: String(Math.round(raw.value * 100) / 100)
    }).toString();
}

export function resultFromQuery(search) {
    const q = new URLSearchParams(search);
    const mode = q.get('mode') ?? 'time';
    const sex = q.get('sex') ?? 'm';
    const stroke = Object.keys(SLUG).find(key => SLUG[key] === q.get('stroke'));
    const input = q.get(mode === 'time' ? 't' : 'p');
    if (!stroke || !['m', 'f'].includes(sex) || !input || !/^\d+(\.\d+)?$/.test(input)) return null;
    const raw = {
        pool: q.get('pool')?.toUpperCase(),
        gender: sex === 'f' ? 'Women' : 'Men',
        eventKey: q.get('d') + 'm ' + stroke,
        mode,
        value: Number(input)
    };
    return validResult(raw) ? raw : null;
}
