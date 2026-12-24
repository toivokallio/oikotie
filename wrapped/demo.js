// Only for the example: four made-up students and a switcher between them.
// The real page will read signIns.log from the extension's local storage.
import { el } from './motion.js';
import { play } from './player.js';
import { random, summarise } from './stats.js';

const YEAR = 2027;
// months: how busy January to November were. hours: [hour, weight].
const PEOPLE = [
    { id: 'matti', name: 'Matti', seed: 20, total: 216, months: [6, 7, 8, 7, 5, 0, 0, 6, 9, 8, 7], sunday: 0.4, burst: 0.06,
        hours: [[6, 1], [7, 7], [8, 22], [9, 11], [10, 7], [11, 4], [12, 6], [13, 5], [14, 3], [16, 3], [18, 4], [20, 2]],
        mix: i => (i < 5 ? { kampus: 3, nova: 5, studeo: 1 } : { kampus: 8, nova: 3, studeo: 2 }) },
    { id: 'maija', name: 'Maija', seed: 30, total: 391, months: [5, 8, 12, 6, 3, 0, 0, 5, 9, 12, 14], sunday: 1, burst: 0.08,
        hours: [[8, 6], [9, 4], [11, 3], [13, 3], [15, 3], [17, 5], [19, 7], [20, 9], [21, 14], [22, 19], [23, 12], [0, 6], [1, 2]],
        mix: i => (i < 3 ? { studeo: 6, kampus: 3 } : i < 8 ? { studeo: 3, kampus: 5, nova: 4 } : { studeo: 4, kampus: 3, nova: 9 }) },
    { id: 'ville', name: 'Ville', seed: 51, total: 148, months: [1, 2, 14, 2, 1, 0, 0, 1, 16, 3, 5], sunday: 1.4, burst: 0.75,
        hours: [[9, 4], [10, 5], [12, 6], [14, 9], [15, 11], [16, 13], [17, 9], [18, 7], [19, 6], [21, 3]],
        mix: () => ({ kampus: 5, nova: 4, studeo: 1 }) },
    { id: 'aino', name: 'Aino', seed: 96, total: 27, months: [3, 3, 2, 2, 1, 0, 0, 4, 5, 3, 3], sunday: 0.3, burst: 0,
        hours: [[8, 2], [9, 4], [10, 6], [12, 4], [13, 5], [15, 1]],
        mix: () => ({ nova: 1 }) }
];

function choose(weights, rand) {
    let x = rand() * weights.reduce((sum, [, w]) => sum + w, 0);
    return (weights.find(([, w]) => (x -= w) < 0) || weights[0])[0];
}

function makeLog({ seed, total, months, hours, sunday, burst, mix }) {
    const rand = random(seed);
    const log = {};
    const crunch = months.map(() => 6 + Math.floor(rand() * 18));
    for (let i = 0; i < total; i++) {
        const month = choose(months.map((w, k) => [k, w]), rand);
        const days = Array.from({ length: new Date(YEAR, month + 1, 0).getDate() }, (_, d) => {
            const weekday = new Date(YEAR, month, d + 1).getDay();
            const near = Math.abs(d - crunch[month]) < 2 ? burst * 60 : 0;
            const school = (month === 7 && d < 10) ? 0 : 1;
            return [d + 1, school * ((weekday === 0 ? sunday : weekday === 6 ? 0.25 : 1) + near)];
        });
        const key = `${YEAR}-${String(month + 1).padStart(2, '0')}-${String(choose(days, rand)).padStart(2, '0')}T${String(choose(hours, rand)).padStart(2, '0')}`;
        const id = choose(Object.entries(mix(month)), rand);
        log[key] = { ...log[key], [id]: (log[key]?.[id] || 0) + 1 };
    }
    return log;
}

const stage = document.getElementById('stage');
const people = document.getElementById('people');
const query = new URLSearchParams(location.search);
let player;

function show(person, card = 0) {
    player?.stop();
    const stats = summarise(makeLog(person), YEAR);
    for (const node of people.querySelectorAll('button')) node.setAttribute('aria-pressed', String(node.dataset.id === person.id));
    player = play(stage, stats, card);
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
await Promise.all([document.fonts.load('40px "Dela Gothic One"', 'Aäö1'), document.fonts.load('600 20px "Familjen Grotesk"', 'Aäö1')]);
show(PEOPLE.find(p => p.id === query.get('p')) || PEOPLE[0], Number(query.get('card')) || 0);
