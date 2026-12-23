import { copyLink, native, toast } from './ui/common.js';
import { trackGoal } from './helpers/analytics.js';
import { markPath, markStroke } from './data/mark.js';

const url = 'https://fina.borozdov.ru/';

function renderQR() {
    const container = document.getElementById('qr-container');
    if (!container || typeof QRCode === 'undefined') return;

    const OBSIDIAN = '#0d0d0d', TITAN = '#fafafa';

    // Матрица — из скрытого экземпляра библиотеки
    const probe = document.createElement('div');
    const qr = new QRCode(probe, {
        text: url,
        width: 10,
        height: 10,
        correctLevel: QRCode.CorrectLevel.H
    });
    const model = qr._oQRCode;
    if (!model) return;
    const n = model.getModuleCount();

    const cell = 16, quiet = 4;
    const size = (n + quiet * 2) * cell;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = TITAN;
    ctx.fillRect(0, 0, size, size);

    const inEye = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);

    // Центральная печать (при H допустимо до 30% перекрытия — тут ~7%)
    const span = n >= 29 ? 9 : 7;
    const start = Math.floor((n - span) / 2), end = start + span - 1;
    const inSeal = (r, c) => r >= start && r <= end && c >= start && c <= end;

    // Модули данных — сплошные полновесные квадраты
    ctx.fillStyle = OBSIDIAN;
    for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
            if (inEye(r, c) || inSeal(r, c) || !model.isDark(r, c)) continue;
            ctx.fillRect((quiet + c) * cell, (quiet + r) * cell, cell, cell);
        }
    }

    // Глаза — монолит без скруглений
    const drawEye = (row, col) => {
        const x = (quiet + col) * cell, y = (quiet + row) * cell;
        ctx.fillStyle = OBSIDIAN;
        ctx.fillRect(x, y, 7 * cell, 7 * cell);
        ctx.fillStyle = TITAN;
        ctx.fillRect(x + cell, y + cell, 5 * cell, 5 * cell);
        ctx.fillStyle = OBSIDIAN;
        ctx.fillRect(x + 2 * cell, y + 2 * cell, 3 * cell, 3 * cell);
    };
    drawEye(0, 0);
    drawEye(0, n - 7);
    drawEye(n - 7, 0);

    // Печать: обсидиановый квадрат + титановая литера
    const sx = (quiet + start) * cell, sy = sx;
    const sSize = span * cell, pad = cell * 0.3;
    ctx.fillStyle = OBSIDIAN;
    if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(sx + pad, sy + pad, sSize - pad * 2, sSize - pad * 2, cell * 0.4);
        ctx.fill();
    } else {
        ctx.fillRect(sx + pad, sy + pad, sSize - pad * 2, sSize - pad * 2);
    }
    ctx.fillStyle = TITAN;
    ctx.save();
    ctx.translate(sx + pad, sy + pad);
    const scale = (sSize - pad * 2) / 100;
    ctx.scale(scale, scale);
    const mark = new Path2D(markPath);
    ctx.fill(mark);
    ctx.strokeStyle = TITAN;
    ctx.lineJoin = 'round';
    ctx.lineWidth = markStroke;
    ctx.stroke(mark);
    ctx.restore();
    container.replaceChildren();
    container.appendChild(canvas);
}

renderQR();
document.getElementById('copy-qr').onclick = () => copyLink(url);
const share = document.getElementById('share-qr-btn');
share.hidden = !native && !navigator.share;
share.onclick = async () => {
    trackGoal('qr_share_click');
    try {
        const data = { title: 'Калькулятор очков FINA', url };
        if (native) await window.Capacitor.Plugins.Share.share(data);
        else await navigator.share(data);
    } catch (error) {
        if (error.name !== 'AbortError' && !/cancel/i.test(error.message)) toast('Скопируй ссылку и отправь её вручную');
    }
};
