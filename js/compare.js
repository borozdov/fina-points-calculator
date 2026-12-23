import { Calculator } from './core/Calculator.js';
import { POOLS } from './core/Swim.js';
import { fmt, parseT, resultQuery } from './helpers/utils.js';

const form = document.getElementById('course-compare');
const output = document.getElementById('equivalent');
const link = document.getElementById('compare-result');

function update() {
    const { course, gender, eventKey, swimTime } = form.elements;
    const pool = course.value === 'SCM' ? 'LCM' : 'SCM';
    const time = parseT(swimTime.value.trim());
    const base = code => Calculator.getBase(code, gender.value, eventKey.value);
    const points = Calculator.calcPts(base(course.value), time);
    const limit = Calculator.calcTime(base(pool), points);
    link.hidden = !Number.isFinite(limit);
    swimTime.setAttribute('aria-invalid', String(link.hidden && swimTime.value !== ''));
    if (link.hidden) {
        output.textContent = Number.isFinite(points)
            ? 'Подбери время в диапазоне от 1 до 9999 очков'
            : 'Введи время, например 1:00.00';
        return;
    }
    const actual = Calculator.calcPts(base(pool), limit);
    output.textContent = `${POOLS[pool]} м · ${fmt(limit)} · ${actual} очк.`;
    if (actual !== points) output.textContent += ` (цель ${points})`;
    link.href = '/#swim?' + resultQuery({ pool, gender: gender.value, eventKey: eventKey.value, mode: 'points', value: points });
}

form.oninput = update;
form.onsubmit = event => {
    event.preventDefault();
    form.elements.swimTime.blur();
};
update();
