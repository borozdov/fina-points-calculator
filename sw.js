// Обновление вступает в силу по кнопке или когда закрыты все вкладки.
importScripts('/js/table-paths.js');
const CACHE_NAME = 'fina-calc-v39';
const ASSETS = [
    '/', '/qr/', '/404.html', '/favicon.ico', '/manifest.json',
    '/excel/fina-points-calculator.xlsx', '/excel/base-times.csv', '/excel/fina-points.csv', '/excel/ranks.csv',
    '/assets/fonts/BorozdovDisplay-Black.woff2',
    '/assets/fonts/BorozdovDisplay-Bold.woff2',
    '/assets/fonts/BorozdovDisplay-ExtraBold.woff2',
    '/assets/fonts/BorozdovDisplay-Medium.woff2',
    '/assets/fonts/BorozdovDisplay-Regular.woff2',
    '/assets/fonts/BorozdovDisplay-SemiBold.woff2',
    '/assets/fonts/inter-cyrillic.woff2',
    '/assets/fonts/inter-latin.woff2',
    '/assets/fonts/jetbrains-mono-cyrillic.woff2',
    '/assets/fonts/jetbrains-mono-latin.woff2',
    '/assets/img/apple-touch-icon.png',
    '/assets/img/favicon.png',
    '/assets/img/icon-192.png',
    '/assets/img/icon-512.png',
    '/assets/img/icon-maskable-512.png',
    '/assets/img/icon.svg',
    '/assets/img/icons.svg',
    '/assets/img/signature-white.svg',
    '/assets/img/signature.svg',
    '/assets/img/wave.svg',
    '/css/fonts.css',
    '/css/mobile.css',
    '/css/pages.css',
    '/css/style.css',
    '/css/tokens.css',
    '/js/app.js',
    '/js/core/Calculator.js',
    '/js/core/Storage.js',
    '/js/core/Swim.js',
    '/js/data/constants.js',
    '/js/data/mark.js',
    '/js/data/standards.js',
    '/js/helpers/analytics.js',
    '/js/helpers/utils.js',
    '/js/lib/qrcode.min.js',
    '/js/pages.js',
    '/js/compare.js',
    '/js/qr.js',
    '/js/theme.js',
    '/js/ui/Favorites.js',
    '/js/ui/NativeChrome.js',
    '/js/ui/PWAInstall.js',
    '/js/ui/Share.js',
    '/js/ui/common.js',
    ...TABLE_PATHS
];
const paths = new Set(ASSETS);

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(async cache => {
        const results = await Promise.allSettled(ASSETS.map(async path => {
            const response = await fetch(path, {cache: 'reload'});
            const mime = response.headers.get('content-type') || '';
            // Хостинг может вернуть index.html со статусом 200 вместо пропавшего модуля.
            if (!response.ok || (path.startsWith('/js/') && !/javascript|ecmascript/i.test(mime)) ||
                (path.endsWith('.css') && !mime.includes('text/css'))) throw Error(path);
            await cache.put(path, response);
        }));
        // При сбое основной группы не подменяем рабочую версию неполной.
        const missing = ASSETS.filter((path, i) => results[i].status === 'rejected' &&
            (path === '/' || path.startsWith('/js/') || path.startsWith('/css/')));
        if (missing.length) throw Error('Не удалось загрузить ' + missing.join(', '));
    }));
});

self.addEventListener('message', event => {
    if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        // В v33 это свойство регистрации включалось и оставалось активным после обновления.
        await self.registration.navigationPreload?.disable().catch(() => {});
        const keys = await caches.keys();
        await Promise.all(keys.filter(key => key.startsWith('fina-calc-') && key !== CACHE_NAME)
            .map(key => caches.delete(key)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== self.location.origin) return;
    const path = url.pathname.replace(/\/index\.html$/, '/');
    const navigation = request.mode === 'navigate';
    if (navigation && !paths.has(path) && paths.has(path + '/')) {
        url.pathname += '/';
        event.respondWith(Response.redirect(url.href, 302));
        return;
    }
    if (!paths.has(path) && !navigation) return;
    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        if (paths.has(path)) {
            // Параметры содержат состояние интерфейса. HTML общий для всех ссылок.
            const stored = await cache.match(path, {ignoreSearch: true});
            if (stored && !stored.redirected) return stored;
        }
        try {
            const response = await fetch(request, {cache: 'no-cache'});
            if (navigation && response.redirected) return Response.redirect(response.url, 302);
            if (response.status === 200 && response.type === 'basic' && paths.has(path) && !url.search) {
                await cache.put(path, response.clone()).catch(() => {});
            }
            return response;
        } catch (error) {
            if (navigation) return await cache.match('/404.html') || await cache.match('/') || Response.error();
            throw error;
        }
    })());
});
