import { nativeShare } from './NativeChrome.js';
import { eventName, resultQuery } from '../helpers/utils.js';
import { GENDERS, POOLS, RANKS, swimName } from '../core/Swim.js';
import { trackGoal } from '../helpers/analytics.js';
import { native, copyLink, toast } from './common.js';

const $ = id => document.getElementById(id);

async function artwork(path) {
    const img = new Image();
    img.src = path;
    await img.decode();
    return img;
}

async function drawCard(result) {
    const { raw, timeStr, ptsStr, rank, pace } = result;
    const dark = document.documentElement.dataset.theme === 'obsidian';
    const colors = getComputedStyle(document.documentElement);
    const role = key => colors.getPropertyValue('--bz-' + key).trim();
    const [wave, signature] = await Promise.all([
        artwork('/assets/img/wave.svg'),
        artwork('/assets/img/signature' + (dark ? '-white' : '') + '.svg'),
        document.fonts.load('800 60px "BOROZDOV Display"', 'Вольный стиль'),
        document.fonts.load('500 36px "BOROZDOV Display"', 'Время'),
        document.fonts.load('700 140px "JetBrains Mono"', '0:00.00')
    ]);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1080;
    canvas.setAttribute('aria-label', swimName(raw) + ', ' + timeStr + ', ' + ptsStr + ' очк.');
    canvas.setAttribute('role', 'img');
    const ctx = canvas.getContext('2d');
    const text = (str, x, y, font, color, align = 'left', max = 944) => {
        ctx.fillStyle = role(color);
        ctx.font = font;
        ctx.textAlign = align;
        ctx.fillText(str, x, y, max);
    };
    const line = y => {
        ctx.fillStyle = role('line');
        ctx.fillRect(68, y, 944, 2);
    };
    ctx.fillStyle = role('canvas');
    ctx.fillRect(0, 0, 1080, 1080);
    const label = '500 36px "BOROZDOV Display"';
    const title = '800 60px "BOROZDOV Display"';
    text('FINA Points', 68, 110, title, 'ink');
    ctx.drawImage(signature, 714, 70, 298, 31);
    line(164);
    text(eventName(raw.eventKey), 68, 264, title, 'ink');
    text(GENDERS[raw.gender] + ' · Бассейн ' + POOLS[raw.pool] + ' м', 68, 326, label, 'soft');

    ctx.globalAlpha = .3;
    ctx.filter = dark ? 'invert(1)' : 'none';
    ctx.drawImage(wave, 478, 334, 750, 340);
    ctx.filter = 'none';
    ctx.globalAlpha = 1;
    const byTime = raw.mode === 'time';
    const main = byTime ? ptsStr : timeStr;
    text(byTime ? 'Очки FINA' : 'Время', 68, 446, label, 'soft');
    const size = Math.min(184, Math.floor(1520 / main.length));
    text(main, 58, 618, '700 ' + size + 'px "JetBrains Mono"', 'ink');
    line(681);
    const rows = [
        [byTime ? 'Время' : 'Очки FINA', byTime ? timeStr : ptsStr],
        ['Темп на 100 м', pace],
        ['Разряд по времени', RANKS[rank] || 'Без разряда']
    ];
    rows.forEach(([name, value], i) => {
        text(name, 68, 754 + i * 80, label, 'soft');
        text(value, 1012, 754 + i * 80, i === 2 ? '800 42px "BOROZDOV Display"' :
            '700 44px "JetBrains Mono"', 'ink', 'right', 500);
    });
    line(958);
    text('fina.borozdov.ru', 68, 1030, label, 'soft');
    return canvas;
}

export async function showSharing(result) {
    const { raw, timeStr, ptsStr } = result;
    trackGoal('share_result', {type: raw.mode === 'time' ? 'pts' : 'time'});
    const url = 'https://fina.borozdov.ru/?' + resultQuery(raw);
    const text = swimName(raw) + '\n' + timeStr + ' · ' + ptsStr + ' очк. FINA\n' + url;
    const dialog = $('sharing');
    const send = $('send');
    $('copy').onclick = () => copyLink(url);
    $('copy-field').hidden = true;
    $('share-preview').textContent = 'Готовлю карточку…';
    send.disabled = true;
    send.hidden = false;
    dialog.showModal();
    try {
        const canvas = await drawCard(result);
        if (!dialog.open) return;
        $('share-preview').replaceChildren(canvas);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw Error('PNG');
        const file = new File([blob], 'fina-result.png', { type: 'image/png' });
        const canShareImage = navigator.share && navigator.canShare?.({files: [file]});
        send.querySelector('span').textContent = native || canShareImage ? 'Поделиться' : 'Скачать карточку';
        send.disabled = false;
        send.onclick = async () => {
            try {
                if (native) await nativeShare(blob, text);
                else if (canShareImage) await navigator.share({files: [file], title: 'FINA Points', text});
                else {
                    const link = document.createElement('a');
                    link.href = URL.createObjectURL(blob);
                    link.download = file.name;
                    link.click();
                    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
                }
            } catch (error) {
                if (error.name !== 'AbortError' && !/cancel/i.test(error.message)) toast('Не удалось отправить. Скопируй ссылку');
            }
        };
    } catch {
        $('share-preview').textContent = 'Не удалось собрать карточку. Можно отправить ссылку на расчёт.';
        send.hidden = true;
    }
}
