// Only for the example: four made-up students and a switcher between them.
// The real page is ui/wrapped/index.html, which reads the extension's own log.
import { el } from '../ui/wrapped/motion.js';
import { play } from '../ui/wrapped/player.js';
import { summarise } from '../ui/wrapped/stats.js';
import { PEOPLE, YEAR, makeLog } from './people.js';

const stage = document.getElementById('stage');
const people = document.getElementById('people');
const query = new URLSearchParams(location.search);
let lang = query.get('lang') === 'en' ? 'en' : 'fi';
let current;
let player;

function show(person, card = 0) {
    player?.stop();
    current = person;
    const stats = summarise(makeLog(person), YEAR);
    for (const node of people.querySelectorAll('[data-id]')) node.setAttribute('aria-pressed', String(node.dataset.id === person.id));
    player = play(stage, stats, { lang, start: card });
    window.wrapped = { stats, player };
}

people.append(el('span', '', 'Esimerkki, keksityt luvut:'));
for (const person of PEOPLE) {
    const node = el('button', '', person.name);
    node.type = 'button';
    node.dataset.id = person.id;
    node.onclick = () => { show(person); node.blur(); };
    people.append(node);
}
const other = el('button', '', lang === 'en' ? 'Suomeksi' : 'In English');
other.type = 'button';
other.onclick = () => {
    lang = lang === 'en' ? 'fi' : 'en';
    other.textContent = lang === 'en' ? 'Suomeksi' : 'In English';
    show(current);
    other.blur();
};
people.append(other);
await Promise.all([document.fonts.load('40px "Dela Gothic One"', 'Aäö1'), document.fonts.load('600 20px "Familjen Grotesk"', 'Aäö1')]);
show(PEOPLE.find(p => p.id === query.get('p')) || PEOPLE[0], Number(query.get('card')) || 0);
