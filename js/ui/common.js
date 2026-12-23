import { nativeShare, syncNativeChrome } from './NativeChrome.js';
import { trackGoal } from '../helpers/analytics.js';

const $ = id => document.getElementById(id);
const nativeTheme = () => document.documentElement.dataset.theme === 'titan' ? 'light' : 'dark';
export const native = !!window.Capacitor?.isNativePlatform?.();

if (native) {
    syncNativeChrome(nativeTheme());
    document.addEventListener('themechange', () => syncNativeChrome(nativeTheme()));
    document.addEventListener('click', event => {
        const anchor = event.target.closest('a');
        if (!anchor) return;
        if (anchor.origin === location.origin) {
            // WebViewLocalServer в html5mode отдаёт главную для URL без расширения.
            if (anchor.pathname !== '/' && anchor.pathname.endsWith('/')) {
                event.preventDefault();
                location.assign(anchor.pathname + 'index.html' + anchor.search + anchor.hash);
            } else if (/\.(xlsx|csv)$/.test(anchor.pathname)) {
                event.preventDefault();
                fetch(anchor.href).then(response => {
                    if (!response.ok) throw Error('HTTP ' + response.status);
                    return response.blob();
                }).then(blob => nativeShare(blob, 'FINA Points', anchor.pathname.split('/').pop()))
                    .catch(error => {
                        if (!/cancel/i.test(error.message)) toast('Не удалось открыть файл');
                    });
            }
            return;
        }
        if (anchor.protocol !== 'https:') return;
        if (!window.Capacitor.Plugins?.Browser?.open) return;
        event.preventDefault();
        window.Capacitor.Plugins.Browser.open({ url: anchor.href })
            .catch(() => window.open(anchor.href, '_blank', 'noopener'));
    });
}

document.addEventListener('themechange', event => {
    if (event.detail?.manual) trackGoal('theme_toggle', {lik: nativeTheme()});
});
$('qr-btn')?.addEventListener('click', () => trackGoal('open_qr'));
document.querySelectorAll('#author-exit, .byline').forEach(link => {
    link.addEventListener('click', () => trackGoal('to_site'));
});
$('blog-exit')?.addEventListener('click', () => trackGoal('to_blog'));

export function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', '/assets/img/icons.svg#' + name);
    svg.append(use);
    return svg;
}

let toastTimer;
export function toast(message, undo) {
    const region = $('toast');
    (document.querySelector('dialog[open]') || document.body).append(region);
    region.replaceChildren(message);
    if (undo) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Отменить';
        button.onclick = () => {
            region.hidden = true;
            undo();
        };
        region.append(button);
    }
    region.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { region.hidden = true; }, undo ? 7000 : 3000);
}

export async function copyLink(url) {
    try {
        await navigator.clipboard.writeText(url);
        toast('Ссылка скопирована');
    } catch {
        const field = $('copy-field');
        field.hidden = false;
        field.value = url;
        field.focus();
        field.select();
        toast('Выдели и скопируй ссылку');
    }
}

for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('close', () => {
        if (dialog.contains($('toast'))) document.body.append($('toast'));
    });
    dialog.querySelector('[data-close]')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
        if (event.target !== dialog) return;
        const { left, right, top, bottom } = dialog.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
    });
}
