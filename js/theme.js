// Синхронно в head, до таблиц стилей. Старый fina_lik понятен и предыдущим версиям PWA.
(() => {
    function apply(stored, manual = false) {
        const light = stored === 'light' || stored === 'titan' ||
            (!['dark', 'obsidian'].includes(stored) && matchMedia('(prefers-color-scheme: light)').matches);
        document.documentElement.dataset.theme = light ? 'titan' : 'obsidian';
        document.querySelector('meta[name=theme-color]').content = light ? '#fafafa' : '#0d0d0d';
        const button = document.getElementById('theme-toggle');
        if (button) {
            button.title = light ? 'Включить тёмную тему' : 'Включить светлую тему';
            button.setAttribute('aria-label', button.title);
        }
        document.dispatchEvent(new CustomEvent('themechange', {detail: {manual}}));
    }

    let stored;
    try {
        stored = localStorage.getItem('fina_lik');
        localStorage.removeItem('fina_theme');
    } catch { /* Запрет хранилища не мешает выбрать тему. */ }
    apply(stored);
    window.addEventListener('storage', event => {
        if (event.key === 'fina_lik') apply(event.newValue);
    });
    document.addEventListener('DOMContentLoaded', () => {
        const button = document.getElementById('theme-toggle');
        apply(document.documentElement.dataset.theme);
        button?.addEventListener('click', () => {
            const next = document.documentElement.dataset.theme === 'titan' ? 'dark' : 'light';
            try { localStorage.setItem('fina_lik', next); } catch { /* Только до перезагрузки. */ }
            apply(next, true);
        });
    });
})();
