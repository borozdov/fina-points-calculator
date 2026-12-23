import { BT, STD_MAP, RANKS } from '../data/constants.js';
import { parseT, parseEventInfo } from '../helpers/utils.js';
import { STANDARDS } from '../data/standards.js';

export class Calculator {
    static getBase(pool, gender, eventKey) {
        const base = BT[pool]?.[gender]?.[eventKey];
        return Number.isFinite(base) ? base : NaN;
    }

    // Считаем в целых сотых. Целочисленное деление отбрасывает дробь
    // ровно один раз, без потери очка из-за погрешности на границе.
    static calcPts(base, time) {
        if (![base, time].every(n => Number.isFinite(n) && n >= 0.01)) return NaN;
        const b = BigInt(Math.round(base * 100));
        const t = BigInt(Math.round(time * 100));
        return Number(1000n * b ** 3n / t ** 3n);
    }

    // Максимальное время, которое даёт не меньше цели. Иногда одна сотая
    // перескакивает через целое очко: фактический балл тогда больше цели.
    static calcTime(base, points) {
        if (!Number.isFinite(base) || base < 0.01 || !Number.isInteger(points) || points < 1 || points > 9999) return NaN;
        const estimate = Math.round(base * 100) * Math.cbrt(1000 / points);
        const c = Math.round(estimate);
        return (Calculator.calcPts(base, c / 100) >= points ? c : c - 1) / 100;
    }

    static getStandards(pool, gender, eventKey) {
        if (!Number.isFinite(Calculator.getBase(pool, gender, eventKey))) return [];
        const { dist, style } = parseEventInfo(eventKey);
        const course = pool === 'SCM' ? '25m' : '50m';
        const ranks = STANDARDS[gender.toLowerCase()]?.[course]?.[dist + ', ' + STD_MAP[style]];
        if (!ranks) return [];
        return RANKS.filter(rank => ranks[rank]).map(rank => [rank, parseT(ranks[rank])]);
    }

    static getRank(pool, gender, eventKey, time) {
        if (!Number.isFinite(time) || time <= 0) return '';
        return Calculator.getStandards(pool, gender, eventKey).find(([, t]) => time <= t)?.[0] || '';
    }

    static getNextRank(pool, gender, eventKey, time) {
        if (!Number.isFinite(time) || time <= 0) return null;
        const next = Calculator.getStandards(pool, gender, eventKey).reverse().find(([, t]) => t < time);
        return next ? { rank: next[0], time: next[1] } : null;
    }
}
