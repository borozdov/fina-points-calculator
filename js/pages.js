import './ui/common.js';

const filter = document.getElementById('filter');
if (filter) {
    filter.hidden = false;
    const sections = document.querySelectorAll('.catalog section');
    filter.oninput = () => {
        const terms = filter.value.trim().toLowerCase().split(/\s+/);
        for (const section of sections) {
            for (const item of section.querySelectorAll('li')) {
                const name = item.textContent;
                item.hidden = !terms.every(term => /^\d+$/.test(term) ? name.startsWith(term + ' ') : name.includes(term));
            }
            section.hidden = !section.querySelector('li:not([hidden])');
        }
        document.getElementById('no-match').hidden = !!document.querySelector('.catalog section:not([hidden])');
    };
    filter.oninput();
}
