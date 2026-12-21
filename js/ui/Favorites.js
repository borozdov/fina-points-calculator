import { StorageManager } from '../core/Storage.js';
import { calculate, swimName } from '../core/Swim.js';
import { resultQuery } from '../helpers/utils.js';
import { trackGoal } from '../helpers/analytics.js';
import { icon, toast } from './common.js';

const $ = id => document.getElementById(id);
const history = $('history');
const list = $('history-list');
const save = $('save');
let entries = StorageManager.getFavs();
let current = null;
let restore;

function indexOfCurrent() {
    if (!current) return -1;
    const key = resultQuery(current.raw);
    return entries.findIndex(entry => resultQuery(entry.raw) === key);
}

export function syncFavorite(result) {
    current = result;
    const saved = indexOfCurrent() !== -1;
    save.setAttribute('aria-pressed', String(saved));
    save.querySelector('span').textContent = saved ? 'Сохранено' : 'Сохранить';
    save.title = saved ? 'Убрать из избранного' : 'Добавить в избранное';
}

function row(entry, index) {
    const item = document.createElement('div');
    item.className = 'saved-row';
    const result = calculate(entry.raw);
    const main = document.createElement(result ? 'button' : 'div');
    const caption = document.createElement('span');
    const values = document.createElement('strong');
    if (result) {
        caption.textContent = swimName(result.raw);
        values.textContent = result.timeStr + ' · ' + result.ptsStr + ' очк.';
        main.onclick = () => {
            history.close();
            trackGoal('restore_favorite');
            restore(entry.raw);
        };
    } else {
        caption.textContent = entry.event;
        values.textContent = String(entry.input).replace(/^[^\d]+/, '') + ' → ' + entry.result;
    }
    main.append(caption, values);
    const remove = document.createElement('button');
    remove.className = 'icon-btn';
    remove.setAttribute('aria-label', 'Удалить ' + caption.textContent + ' ' + values.textContent);
    remove.append(icon('close'));
    remove.onclick = () => {
        trackGoal('delete_favorite');
        removeEntry(index);
        const next = list.children[Math.min(index, list.children.length - 1)];
        (next?.lastChild || history.querySelector('[data-close]')).focus();
    };
    item.append(main, remove);
    return item;
}

function render() {
    $('fav-count').textContent = entries.length;
    $('fav-count').hidden = !entries.length;
    $('fav-toggle').setAttribute('aria-label', entries.length ? 'Избранное ' + entries.length : 'Избранное');
    $('no-favs').hidden = !!entries.length;
    $('clear-history').hidden = !entries.length;
    list.replaceChildren(...entries.map(row));
    syncFavorite(current);
}

function replace(next, message) {
    $('toast').hidden = true;
    const prev = entries;
    entries = next;
    render();
    const persisted = StorageManager.saveFavs(entries);
    if (!persisted) toast('Хранилище недоступно. Изменения останутся до перезагрузки');
    else if (message) toast(message, () => replace(prev));
}

function removeEntry(index) {
    replace(entries.filter((_, i) => i !== index), 'Заплыв удалён');
}

export function initFavorites(load) {
    restore = load;
    render();
    $('fav-toggle').onclick = () => {
        trackGoal('toggle_favorites');
        history.showModal();
    };
    $('clear-history').onclick = () => $('confirm-clear').showModal();
    $('cancel-clear').onclick = () => $('confirm-clear').close();
    $('accept-clear').onclick = () => {
        trackGoal('clear_favorites');
        $('confirm-clear').close();
        history.close();
        replace([], 'Избранное очищено');
    };
    save.onclick = () => {
        if (!current) return;
        const index = indexOfCurrent();
        if (index !== -1) return removeEntry(index);
        trackGoal('add_favorite');
        const {raw, timeStr, ptsStr} = current;
        const item = { id: Date.now(), raw, event: swimName(raw), input: timeStr, result: ptsStr + ' очк.' };
        replace([item, ...entries]);
    };
}
