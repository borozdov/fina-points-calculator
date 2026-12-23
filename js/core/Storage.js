import { validResult } from '../helpers/utils.js';

const KEY = 'fina_favs';

export class StorageManager {
    static getFavs() {
        try {
            const entries = JSON.parse(localStorage.getItem(KEY) || '[]');
            if (!Array.isArray(entries)) return [];
            // Старые записи без raw по-прежнему можно прочитать и удалить.
            return entries.filter(item => item && (validResult(item.raw) ||
                [item.event, item.input, item.result].every(text => typeof text === 'string')));
        } catch {
            return [];
        }
    }

    static saveFavs(entries) {
        try {
            if (entries.length) localStorage.setItem(KEY, JSON.stringify(entries));
            else localStorage.removeItem(KEY);
            return true;
        } catch {
            // Изменения в памяти страницы остаются доступны в приватном режиме.
            return false;
        }
    }
}
