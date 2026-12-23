const METRIKA_ID = 107084687;

if (location.hostname === 'fina.borozdov.ru' && !window.Capacitor?.isNativePlatform?.() &&
    ['/', '/index.html', '/qr/', '/qr/index.html'].includes(location.pathname)) {
    (function (m, e, t, r, i, k, a) {
        m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments) };
        m[i].l = 1 * new Date();
        for (var j = 0; j < document.scripts.length; j++) { if (document.scripts[j].src === r) { return; } }
        k = e.createElement(t), a = e.getElementsByTagName(t)[0], k.async = 1, k.src = r, a.parentNode.insertBefore(k, a)
    })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js?id=' + METRIKA_ID, 'ym');

    ym(METRIKA_ID, 'init', { ssr: true, webvisor: true, clickmap: true, ecommerce: "dataLayer", referrer: document.referrer, url: location.href, accurateTrackBounce: true, trackLinks: true });
}

export function trackGoal(name, params) {
    try {
        if (typeof window.ym === 'function') window.ym(METRIKA_ID, 'reachGoal', name, params);
    } catch { /* Блокировка счётчика не влияет на расчёт. */ }
}
