import { trackGoal } from '../helpers/analytics.js';
import { native } from './common.js';

export function initPWA(keepDraft) {
    if (native) return;
    registerWorker(keepDraft);
    const install = document.getElementById('install-btn');
    const modal = document.getElementById('install-modal');
    const action = document.getElementById('install-action-btn');
    const mobile = document.getElementById('mobile-install');
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let prompt;
    mobile.hidden = install.hidden = !!standalone;
    window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault();
        prompt = event;
        mobile.hidden = install.hidden = !!standalone;
    });
    window.addEventListener('appinstalled', () => {
        prompt = null;
        mobile.hidden = install.hidden = true;
        modal.close();
        trackGoal('pwa_installed');
    });
    install.onclick = () => {
        trackGoal('install_open');
        action.hidden = !prompt;
        document.getElementById('install-text').textContent = prompt
            ? 'Установи калькулятор, чтобы он открывался с главного экрана без интернета.'
            : ios ? 'Открой меню «Поделиться» в Safari и выбери «На экран Домой».'
            : 'Открой меню браузера и выбери «Установить приложение» или «Добавить на главный экран», если такой пункт доступен.';
        modal.showModal();
    };
    modal.addEventListener('close', () => trackGoal('install_modal_close'));
    action.onclick = async () => {
        if (!prompt) return;
        trackGoal('install_modal_action');
        const request = prompt;
        prompt = null;
        try {
            await request.prompt();
            if ((await request.userChoice).outcome === 'accepted') trackGoal('pwa_install_accepted');
        } catch {
            document.getElementById('install-text').textContent = 'Попробуй установку через меню браузера.';
            action.hidden = true;
            return;
        }
        modal.close();
    };
}

function registerWorker(keepDraft) {
    if (!navigator.serviceWorker) return;
    const sw = navigator.serviceWorker;
    const toast = document.getElementById('update-toast');
    const apply = document.getElementById('update-btn');
    document.getElementById('mobile-update').onclick = () => apply.click();
    let requested = false;
    const offer = worker => {
        if (!sw.controller || !worker) return;
        toast.hidden = false;
        apply.onclick = () => {
            requested = true;
            toast.hidden = true;
            worker.postMessage({type: 'SKIP_WAITING'});
        };
    };
    // Первая установка и обновления в соседней вкладке не сбрасывают поля.
    sw.addEventListener('controllerchange', () => {
        toast.hidden = true;
        if (requested) {
            requested = false;
            keepDraft();
            location.reload();
        }
    });
    sw.register('/sw.js', {updateViaCache: 'none'}).then(registration => {
        offer(registration.waiting);
        registration.addEventListener('updatefound', () => {
            const worker = registration.installing;
            worker?.addEventListener('statechange', () => {
                if (worker.state === 'installed') offer(worker);
            });
        });
    }).catch(() => { /* При запрете SW калькулятор продолжает работать онлайн. */ });
}
