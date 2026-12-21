import { BASE_TIMES, BT } from '../js/data/constants.js';

const today = new Date().toISOString().slice(0, 10);
for (const pool of ['SCM', 'LCM']) {
    const { edition, from, to } = BASE_TIMES[pool];
    const valid = from <= today && today <= to;
    console.log(edition + ' · ' + from + ' — ' + to);
    if (!valid) {
        console.error('На ' + today + ' таблица ' + pool + ' не действует. Обнови BT и BASE_TIMES по https://www.worldaquatics.com/swimming/points');
        process.exitCode = 1;
    }
    for (const gender of ['Men', 'Women']) {
        const values = Object.values(BT[pool][gender]);
        if (values.length !== (pool === 'SCM' ? 18 : 17) || !values.every(t => Number.isFinite(t) && t > 0)) {
            throw new Error('Проверь базовые времена ' + pool + ' ' + gender);
        }
    }
}
