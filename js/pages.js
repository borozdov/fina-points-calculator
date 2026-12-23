import './ui/common.js';

const filter = document.getElementById('filter');
if (filter) {
    const sections = document.querySelectorAll('.catalog section');
    filter.oninput = () => {
        const terms = filter.value.toLowerCase().replace(/(\d+)\s*м(?:етр[а-я]*)?(?=\s|$)/g, '$1')
            .replace(/крол[а-я]*|в\/с|вольн[а-я]*/g, 'вольный')
            .replace(/спин[а-я]*/g, 'спине').replace(/брассом/g, 'брасс').replace(/баттерфля[а-я]*/g, 'баттерфляй')
            .replace(/комплекс[а-я]*/g, 'комплекс').trim().split(/\s+/);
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

if (document.getElementById('course-compare')) import('./compare.js');
