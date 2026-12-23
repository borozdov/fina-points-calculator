import { Calculator } from './Calculator.js';
import { eventName, fmt, parseEventInfo, validResult } from '../helpers/utils.js';

export const POOLS = { SCM: 25, LCM: 50 };
export const GENDERS = { Men: 'Мужчины', Women: 'Женщины' };
export const RANKS = {
    'МСМК': 'МСМК', 'МС': 'МС', 'КМС': 'КМС',
    'I': 'I разряд', 'II': 'II разряд', 'III': 'III разряд',
    'I юн': 'I юношеский', 'II юн': 'II юношеский', 'III юн': 'III юношеский'
};
const SLUG = { Freestyle: 'volnyy-stil', Backstroke: 'na-spine', Breaststroke: 'brass', Butterfly: 'batterflyay', Medley: 'kompleks' };

export function tablePath(pool, eventKey) {
    const { dist, style } = parseEventInfo(eventKey);
    return '/tablica-ochkov/' + pool.toLowerCase() + '/' + dist + '-' + SLUG[style] + '/';
}

export function swimName({ pool, gender, eventKey }) {
    return eventName(eventKey) + ' · ' + POOLS[pool] + ' м · ' + GENDERS[gender].toLowerCase();
}

export function pointsText(points) {
    return points > 9999 ? '>9999' : String(points);
}

export function calculate(raw) {
    if (!validResult(raw)) return null;
    const { pool, gender, eventKey, mode, value } = raw;
    const base = Calculator.getBase(pool, gender, eventKey);
    const time = mode === 'time' ? value : Calculator.calcTime(base, value);
    const points = Calculator.calcPts(base, time);
    const rank = Calculator.getRank(pool, gender, eventKey, time);
    const next = Calculator.getNextRank(pool, gender, eventKey, time);
    const distance = Number(parseEventInfo(eventKey).dist);
    const hundredths = Math.round(time * 100);
    const paceHundredths = Math.round(hundredths * 100 / distance);
    return {
        raw, time, points, rank, next, distance,
        pace: fmt(paceHundredths / 100),
        timeStr: fmt(time), ptsStr: pointsText(points)
    };
}

// Округляем накопленное время. Отрезки тогда складываются ровно в результат.
export function splits(time, distance, step) {
    const total = Math.round(time * 100);
    let previous = 0;
    const rows = [];
    for (let metres = step; metres <= distance; metres += step) {
        const elapsed = Math.round(total * metres / distance);
        rows.push({ metres, lap: (elapsed - previous) / 100, elapsed: elapsed / 100 });
        previous = elapsed;
    }
    return rows;
}
