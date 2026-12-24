// The cards. Each gets the numbers, its colours and a random source seeded by
// the log, and builds its own scene.
import { BOUNCY, SNAP, SOFT, el, reduced, svg } from './motion.js';
import { emblem, emblemImage } from './emblem.js';
import { pucks } from './pucks.js';
import { MONTHS, dateText, duration, percent, times, weekOf } from './stats.js';

const DARK = '#1c1311';
export const COMBOS = {
    blue: { bg: '#2236d4', ink: '#ffffff', a: '#ffd84d', b: '#ff5436', c: '#fdc0db' },
    yellow: { bg: '#ffd84d', ink: DARK, a: '#2236d4', b: '#ff5436', c: '#f58fc4' },
    pink: { bg: '#fdc0db', ink: DARK, a: '#ff5436', b: '#2236d4', c: '#ffd84d' },
    orange: { bg: '#ff5436', ink: DARK, a: '#ffd84d', b: '#2236d4', c: '#fdc0db' },
    mint: { bg: '#93e5b5', ink: '#11243d', a: '#2236d4', b: '#ff5436', c: '#ffd84d' },
    navy: { bg: '#11243d', ink: '#f4f8ff', a: '#ffbd2e', b: '#ff8fbe', c: '#5fd3a0' }
};
// Colour orders for: intro, count, three middle cards, type, last.
export const ORDERS = [
    ['blue', 'yellow', 'pink', 'orange', 'mint', 'yellow', 'blue'],
    ['orange', 'blue', 'mint', 'yellow', 'pink', 'blue', 'orange'],
    ['pink', 'orange', 'yellow', 'mint', 'blue', 'pink', 'navy'],
    ['mint', 'pink', 'blue', 'yellow', 'orange', 'mint', 'pink'],
    ['yellow', 'mint', 'orange', 'pink', 'blue', 'orange', 'mint'],
    ['blue', 'pink', 'mint', 'orange', 'yellow', 'pink', 'orange']
];

const cap = s => s[0].toUpperCase() + s.slice(1);
const pick = (list, rand) => { const fit = list.filter(([ok]) => ok); return fit[Math.floor(rand() * fit.length)][1]; };
export const serviceColors = (stats, combo) => Object.fromEntries(stats.services.map((s, i) => [s.id, [combo.a, combo.b, combo.c][i]]));
const head = text => el('h1', 'head', text);
const note = text => el('p', 'note', text);

// Shrinks a headline until its longest word fits its box.
function fit(node, width) {
    const words = node.textContent.split(/ |(?<=-)/);
    const probe = el('span', '');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
    node.append(probe);
    let widest = 0;
    for (const word of words) { probe.textContent = word; widest = Math.max(widest, probe.getBoundingClientRect().width); }
    probe.remove();
    if (widest > width) node.style.fontSize = `${parseFloat(getComputedStyle(node).fontSize) * width / widest * 0.98}px`;
}

const intro = {
    id: 'intro', ms: 5600,
    build(root, m, { stats, combo, entrance }) {
        const title = head(`Oikotie Wrapped ${stats.year}`);
        title.style.maxWidth = '8.2em';
        const colors = [combo.a, combo.b, combo.c, combo.a, combo.b, combo.c];
        const arrows = svg('svg', { class: 'arrows', viewBox: '0 0 72 100', 'aria-hidden': 'true' });
        const shapes = colors.map((fill, i) => {
            const path = svg('path', { d: 'M6 4Q0 0 0 8V92Q0 100 6 96L68 54Q74 50 68 46Z', fill });
            // Later arrows lie under earlier ones, like the tail of a fast one.
            arrows.prepend(svg('g', { transform: `translate(${i * 54} 0)` }, path));
            return path;
        });
        root.append(arrows, title, note('Kaikki luvut ovat vain tässä selaimessa. Mitään ei lähetetä minnekään.'));
        m.letters(title, { delay: 350, style: entrance });
        shapes.forEach((path, i) => {
            m.play(path, [
                { transform: 'translateX(-420px) scaleX(2.4)' }, { transform: 'none' }
            ], { delay: 500 + (5 - i) * 110, ...BOUNCY });
            if (reduced) return;
            // A push runs through the row twice, then they shoot off.
            for (const at of [2300, 3300]) {
                m.play(path, [{ transform: 'none' }, { transform: 'translateX(14px) scaleX(1.12)', offset: 0.35 }, { transform: 'none' }],
                    { delay: at + i * 70, duration: 620, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'none' });
            }
            m.play(path, [{ transform: 'none' }, { transform: 'translateX(-26px) scaleX(.86)', offset: 0.3 }, { transform: 'translateX(620px) scaleX(1.6)' }],
                { delay: 4650 + (5 - i) * 60, duration: 800, easing: 'cubic-bezier(.6, 0, .8, .4)', fill: 'forwards' });
        });
        m.fade(root.querySelector('.note'), 1300);
    }
};

const count = {
    id: 'count', ms: 9000,
    build(root, m, { stats, combo, entrance, rand }) {
        const title = head(pick([[true, 'Oikotie kirjasi sinut sisään'], [true, 'Oikotie avasi oven'], [true, 'Oikotie hoiti kirjautumisen']], rand));
        const number = el('span', '');
        const unit = el('span', 'unit', stats.total === 1 ? 'kerran' : 'kertaa');
        const text = note(pick([
            [true, 'Jokainen pallo on yksi kirjautuminen. Kokeile koskea niihin.'],
            [stats.total < 60, 'Yksi pallo jokaisesta. Mahtuivat hyvin.'],
            [stats.total > 250, 'Yksi pallo jokaisesta. Ahdasta tuli.']
        ], rand));
        const canvas = el('canvas', 'pile');
        canvas.setAttribute('aria-hidden', 'true');
        const big = el('div', 'big', number, unit);
        root.append(canvas, el('div', 'top', title, text), big);
        m.letters(title, { delay: 350, style: entrance });
        const done = m.roll(number, stats.total, { delay: 700 });
        // Four digits don't fit a phone at full size.
        const room = root.clientWidth - big.offsetLeft * 2;
        if (number.offsetWidth > room) big.style.fontSize = `${parseFloat(getComputedStyle(big).fontSize) * room / number.offsetWidth}px`;
        m.fade(text, 1500);
        const colors = serviceColors(stats, combo);
        pucks(canvas, m, { counts: stats.services.map(s => s.n), colors: stats.services.map(s => colors[s.id]), obstacles: [number, unit], delay: 900 });
        // After the balls have measured it: they must know its full size.
        m.play(unit, [{ transform: 'scale(0) rotate(-20deg)' }, { transform: 'none' }], { delay: done, ...BOUNCY });
        // The number gets a kick when the pile jumps.
        m.play(big, [{ transform: 'none' }, { transform: 'translateY(calc(var(--u) * -3)) rotate(-1.5deg)', offset: 0.3 }, { transform: 'none' }], { delay: 6050, duration: 600, easing: 'ease-out', fill: 'none' });
    }
};

const time = {
    id: 'time', ms: 7800,
    build(root, m, { stats, combo, entrance, rand }) {
        const title = head(pick([[true, 'Säästit noin'], [true, 'Sait takaisin noin'], [true, 'Kelloosi jäi noin']], rand));
        const box = el('div', 'time');
        root.append(title, box);
        // On a narrow screen the headline can take two rows.
        const below = title.offsetTop + title.offsetHeight;
        if (below > box.offsetTop) box.style.top = `${below}px`;
        m.letters(title, { delay: 350, style: entrance });
        duration(stats.minutes).forEach(([value, unit], i) => {
            const number = el('span', '');
            const label = el('span', 'unit', unit);
            box.append(el('div', '', number, label));
            const done = m.roll(number, value, { delay: 800 + i * 350 });
            m.play(label, [{ transform: 'translateY(60%) scale(0)' }, { transform: 'none' }], { delay: done - 400, ...BOUNCY });
        });
        const text = note(pick([
            [true, 'Kymmenen sekuntia kerrallaan.'],
            [stats.minutes < 12, 'Pieni summa, mutta kokonaan sinun.'],
            [stats.minutes >= 12 && stats.minutes < 60, 'Kymmenen sekuntia kerrallaan. Kukaan ei jäänyt kaipaamaan niitä.'],
            [stats.minutes > 60, 'Yli tunti nappeja, joita et koskaan painanut.']
        ], rand));
        root.append(text);
        m.fade(text, 2600);

        const clock = svg('svg', { class: 'clock', viewBox: '-50 -50 100 100', 'aria-hidden': 'true' });
        const face = svg('g');
        face.append(svg('circle', { r: 48, fill: combo.ink }), svg('circle', { r: 43, fill: combo.bg }));
        const C = 2 * Math.PI * 21.5;
        const laps = Math.max(1, Math.ceil(stats.minutes / 60));
        const pies = Array.from({ length: laps }, (_, i) => svg('circle', {
            r: 21.5, fill: 'none', stroke: [combo.a, combo.b, combo.c][i % 3], 'stroke-width': 43, 'stroke-dasharray': `0 ${C}`, transform: 'rotate(-90)'
        }));
        face.append(...pies);
        const marks = Array.from({ length: 12 }, (_, i) => {
            const mark = svg('rect', { x: -0.9, y: -40, width: 1.8, height: i % 3 ? 4 : 8, rx: 0.9, fill: combo.ink });
            face.append(svg('g', { transform: `rotate(${i * 30})` }, mark));
            return mark;
        });
        const minute = svg('rect', { x: -1.5, y: -36, width: 3, height: 38, rx: 1.5, fill: combo.ink });
        const hour = svg('rect', { x: -2, y: -22, width: 4, height: 24, rx: 2, fill: combo.ink });
        face.append(hour, minute, svg('circle', { r: 4, fill: combo.ink }));
        clock.append(face);
        root.append(clock);
        m.play(clock, [{ transform: 'translateY(calc(var(--u) * -100)) rotate(-50deg)' }, { transform: 'none' }], { delay: 300, ...BOUNCY });
        marks.forEach((mark, i) => m.play(mark, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { delay: 900 + i * 45, ...SNAP }));
        const span = 2600 + Math.min(laps - 1, 3) * 500;
        m.tick(span, 1300, p => {
            const minutes = p * stats.minutes;
            minute.setAttribute('transform', `rotate(${minutes * 6})`);
            hour.setAttribute('transform', `rotate(${minutes / 2})`);
            pies.forEach((pie, i) => pie.setAttribute('stroke-dasharray', `${Math.max(0, Math.min(1, minutes / 60 - i)) * C} ${C}`));
        }, 'cubic-bezier(.6, 0, .15, 1)');
        // It rings when it is done.
        m.play(face, [0, 7, -7, 6, -6, 4, -4, 2, 0].map(a => ({ transform: `rotate(${a}deg)` })), { delay: 1300 + span + 80, duration: 620, easing: 'linear', fill: 'none' });
    }
};

const race = {
    id: 'race', ms: 9400,
    build(root, m, { stats, combo, entrance }) {
        const [winner] = stats.services;
        const alone = stats.services.length === 1;
        const level = stats.services.filter(s => s.n === winner.n);
        const tie = level.length > 1;
        [[12, combo.a, 16], [42, combo.b, -13], [74, combo.c, 11]].forEach(([left, color, angle], i) => {
            const beam = el('div', 'beam');
            beam.style.left = `${left}%`;
            beam.style.background = color;
            root.append(beam);
            m.play(beam, [{ transform: `rotate(${angle * 2.6}deg) scaleY(0)` }, { transform: `rotate(${angle}deg)` }], { delay: 200 + i * 160, ...SOFT });
            m.play(beam, [{ transform: `rotate(${angle}deg)` }, { transform: `rotate(${-angle}deg)` }, { transform: `rotate(${angle * 0.6}deg)` }], { delay: 1150 + i * 160, duration: 5400, easing: 'ease-in-out', fill: 'forwards' });
        });
        const question = head(alone ? 'Kisassa oli yksi osallistuja' : 'Kuka voitti vuoden?');
        const answer = head(alone ? `${winner.name} voitti silti` : tie ? 'Se oli tasapeli' : `${winner.name} vei voiton`);
        root.append(question);
        m.letters(question, { delay: 350, style: entrance });

        const months = stats.months.slice(0, 11);
        const running = Object.fromEntries(stats.services.map(s => [s.id, [0]]));
        for (const month of months) for (const s of stats.services) running[s.id].push(running[s.id].at(-1) + (month[s.id] || 0));
        const [start, span] = [1100, 4300];
        const at = (id, p) => { const x = p * 11; const i = Math.min(10, Math.floor(x)); return running[id][i] + (running[id][i + 1] - running[id][i]) * (x - i); };
        const box = el('div', 'race');
        root.append(box);
        const lanes = stats.services.map((s, i) => {
            const bar = el('i');
            bar.style.background = [combo.a, combo.b, combo.c][i];
            const number = el('span', 'count', '0');
            const lane = el('div', 'lane', el('span', 'name', s.name), el('div', 'track', bar), number);
            box.append(lane);
            const ranks = running[s.id].map((n, k) => stats.services.filter((o, j) => running[o.id][k] > n || (running[o.id][k] === n && j < i)).length);
            m.play(lane, [{ opacity: 0, translate: 'calc(var(--u) * -30) 0' }, { opacity: 1, translate: '0 0' }], { delay: 700 + i * 110, ...SNAP });
            m.play(lane, ranks.map((rank, k) => ({ transform: `translateY(calc(var(--row) * ${rank}))`, offset: k / 11, easing: 'cubic-bezier(.5, 0, .2, 1)' })), { delay: start, duration: span, easing: 'linear' });
            return { s, bar, number, lane };
        });
        const month = el('div', 'month', cap(MONTHS[0]));
        root.append(month);
        m.fade(month, 700);
        m.tick(span, start, p => {
            for (const { s, bar, number } of lanes) {
                const n = at(s.id, p);
                const part = n / winner.n;
                bar.style.transform = `translateX(${(part - 1) * 100}%)`;
                number.style.transform = `translateX(calc(var(--track) * ${part}))`;
                number.textContent = Math.round(n);
            }
            month.textContent = cap(MONTHS[Math.min(10, Math.floor(p * 11))]);
        }, 'cubic-bezier(.35, 0, .5, 1)');
        const finish = start + span + 150;
        m.play(question, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(calc(var(--u) * -6))', opacity: 0 }], { delay: finish, duration: 260, easing: 'ease-in' });
        m.play(month, [{ opacity: 1 }, { opacity: 0 }], { delay: finish, duration: 250 });
        root.append(answer);
        m.letters(answer, { delay: finish + 220, style: 'drop' });
        lanes.forEach(({ lane }, i) => {
            if (i >= level.length) m.play(lane, [{ opacity: 1 }, { opacity: 0.38 }], { delay: finish, duration: 400 });
            else m.play(lane, [{ scale: 1 }, { scale: 1.06, offset: 0.3 }, { scale: 1 }], { delay: finish + 200, duration: 700, easing: 'ease-in-out', fill: 'none' });
        });
        const names = level.map(s => s.name);
        const text = note(alone ? 'Muut eivät ilmestyneet paikalle.' : tie ? `${names.slice(0, -1).join(', ')} ja ${names.at(-1)} saivat yhtä monta: ${times(winner.n)}.` : stats.shares.top < 0.45
            ? `Vain ${percent(stats.shares.top)} kaikista. Tiukka kisa.` : `${percent(stats.shares.top)} kaikista kirjautumisistasi.`);
        root.append(text);
        m.fade(text, finish + 700);
    }
};

const year = {
    id: 'year', ms: 7600,
    build(root, m, { stats, combo, entrance, rand }) {
        const month = cap(MONTHS[stats.peakMonth]);
        const title = head(pick([[true, `${month} oli kovin`], [true, `${month} vei voimat`], [true, `${month} ei antanut armoa`], [stats.peakMonth > 7, `${month} karkasi käsistä`]], rand));
        const chart = el('div', 'chart');
        chart.setAttribute('aria-hidden', 'true');
        const top = Math.max(...stats.weeks, 1);
        // With one or two sign-ins a day no day stands out, so the week does.
        const clear = stats.busiest.n > 2;
        const best = clear ? weekOf(new Date(`${stats.busiest.day}T12:00:00`), stats.year) : stats.weeks.indexOf(top);
        root.append(title, chart);
        m.letters(title, { delay: 350, style: entrance });
        stats.weeks.forEach((n, i) => {
            const bar = el('i');
            bar.style.height = `${n / top * 100}%`;
            chart.append(bar);
            m.play(bar, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { delay: 700 + i * 34, ...BOUNCY });
            if (i === best) {
                bar.style.background = combo.a;
                m.play(bar, [{ transform: 'none' }, { transform: 'scaleY(1.12) scaleX(1.5)', offset: 0.3 }, { transform: 'none' }], { delay: 3300, duration: 520, easing: 'ease-out', fill: 'none' });
            }
        });
        const labels = el('div', 'months');
        [0, 2, 4, 6, 8, 10].forEach(k => {
            const span = el('span', '', MONTHS[k].slice(0, -3));
            span.style.left = `${weekOf(new Date(stats.year, k, 1, 12), stats.year) / 48 * 100}%`;
            labels.append(span);
        });
        root.append(labels);
        m.fade(labels, 900);
        const place = p => `calc(var(--side) + (100% - var(--side) * 2) * ${p})`;
        const [, mm, dd] = stats.busiest.day.split('-').map(Number);
        const flag = el('div', 'flag', `${dd}.${mm}.`);
        const middle = (best + 0.5) / 48;
        if (middle > 0.7) { flag.classList.add('left'); flag.style.right = place(1 - middle); } else flag.style.left = place(middle);
        if (clear) root.append(flag);
        // The flag stands clear of the taller bars beside its own.
        const reach = Math.ceil(flag.offsetWidth / chart.clientWidth * 48);
        const under = flag.classList.contains('left') ? stats.weeks.slice(Math.max(0, best - reach), best + 1) : stats.weeks.slice(best, best + reach + 1);
        const drop = chart.clientHeight * (1 - Math.max(...under) / top);
        flag.style.marginBottom = `${-drop}px`;
        m.play(flag, [{ transform: 'scale(0) rotate(-30deg)' }, { transform: 'none' }], { delay: 3350, ...BOUNCY });
        if (stats.monthTotals[5] + stats.monthTotals[6] === 0) {
            const gap = el('div', 'gap', 'kesäloma');
            gap.style.left = place(26.5 / 48);
            root.append(gap);
            m.play(gap, [{ opacity: 0 }, { opacity: 1 }], { delay: 2700, duration: 500 });
        }
        const text = note(clear ? `Vilkkain päiväsi oli ${dateText(stats.busiest.day)}: ${times(stats.busiest.n)}.` : stats.activeDays === 1 ? 'Kirjauduit vain yhtenä päivänä. Muut olivat vapaata.' : `Kirjauduit ${stats.activeDays} eri päivänä. Muut olivat vapaata.`);
        root.append(text);
        m.fade(text, 3500);
    }
};

const SKY = [[0, '#11243d'], [4.5, '#11243d'], [6, '#5a3fa8'], [7.5, '#ff8a6b'], [9, '#fdc0db'], [12, '#8fd3f7'], [16, '#8fd3f7'], [18, '#ffbd2e'], [20, '#ff5436'], [21.5, '#5a3fa8'], [23, '#11243d'], [24, '#11243d']];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
function skyAt(hour) {
    const h = ((hour % 24) + 24) % 24;
    const i = SKY.findIndex(([at]) => at > h);
    const [[h0, c0], [h1, c1]] = [SKY[i - 1], SKY[i]];
    const [a, b] = [rgb(c0), rgb(c1)];
    return a.map((v, k) => Math.round(v + (b[k] - v) * (h - h0) / (h1 - h0)));
}

const sky = {
    id: 'sky', ms: 8200, ownColors: true,
    build(root, m, { stats, entrance, rand }) {
        const peak = stats.peakHour;
        const night = peak >= 21 || peak < 5;
        const stars = Array.from({ length: 46 }, () => {
            const star = el('div', 'star');
            // None behind the headline.
            let [x, y] = [rand(), rand() * 0.64];
            if (y < 0.4 && x < 0.75) y = 0.4 + rand() * 0.24;
            star.style.left = `${x * 100}%`;
            star.style.top = `${y * 100}%`;
            star.style.scale = 0.5 + rand();
            root.append(star);
            return star;
        });
        const sun = svg('svg', { class: 'sun', viewBox: '-50 -50 100 100' });
        const rays = svg('g', { fill: '#ffd84d' });
        for (let i = 0; i < 12; i++) rays.append(svg('path', { d: 'M-6 -36L0 -49L6 -36Z', transform: `rotate(${i * 30})` }));
        sun.append(rays, svg('circle', { r: 32, fill: '#ffd84d' }));
        const moon = svg('svg', { class: 'moon', viewBox: '-50 -50 100 100' }, svg('path', { d: 'M10 -34A35 35 0 1 0 34 14A29 29 0 0 1 10 -34Z', fill: '#f4f8ff' }));
        const wheel = el('div', 'wheel', sun, moon);
        root.append(wheel);
        const title = head(pick([
            [true, `Vakioaikasi on kello ${peak}`],
            [night, `Kello ${peak} olit vielä hommissa`],
            [peak >= 5 && peak < 11, `Kello ${peak} olit jo hommissa`],
            [peak >= 11 && peak < 21, `Kello ${peak} olet parhaimmillasi`]
        ], rand));
        title.style.maxWidth = '10.5em';
        const hours = el('div', 'hours');
        hours.setAttribute('aria-hidden', 'true');
        const top = Math.max(...stats.hours.map(h => h.n), 1);
        const bars = stats.hours.map(({ n }, i) => {
            const bar = el('i');
            bar.style.height = `${n / top * 100}%`;
            hours.append(bar);
            m.play(bar, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { delay: 700 + i * 110, ...BOUNCY });
            return bar;
        });
        const ticks = el('div', 'ticks');
        for (let h = 0; h < 24; h += 3) {
            const span = el('span', '', String(h));
            span.style.left = `${(h + 0.5) / 24 * 100}%`;
            ticks.append(span);
        }
        root.append(hours, ticks);
        const from = peak - 27;
        const paint = p => {
            const hour = from + (peak - from) * p;
            const color = skyAt(hour);
            const light = color[0] * 0.3 + color[1] * 0.59 + color[2] * 0.11 > 115;
            root.style.setProperty('--bg', `rgb(${color})`);
            root.style.setProperty('--ink', light ? '#11243d' : '#f4f8ff');
            root.parentNode.style.setProperty('--ink', light ? '#11243d' : '#f4f8ff');
            const up = Math.cos((hour - 12) * Math.PI / 12);
            sun.style.opacity = Math.max(0, Math.min(1, up * 5 + 1.6));
            moon.style.opacity = Math.max(0, Math.min(1, 1.6 - up * 5));
            wheel.style.transform = `rotate(${(hour - 12) * 15}deg)`;
            const h = ((hour % 24) + 24) % 24;
            const dark = h < 5 ? 1 : h < 7 ? (7 - h) / 2 : h > 22 ? 1 : h > 20 ? (h - 20) / 2 : 0;
            stars.forEach((star, i) => { star.style.opacity = Math.max(0, Math.min(1, dark * 1.6 - (i % 7) * 0.09)); });
        };
        m.tick(3600, 350, paint, 'cubic-bezier(.45, 0, .15, 1)');
        m.play(rays, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(240deg)' }], { duration: 8200, easing: 'linear' });
        m.letters(title, { delay: 2700, style: entrance });
        m.later(3700, () => { bars[peak].style.background = '#ffd84d'; });
        m.play(bars[peak], [{ transform: 'none' }, { transform: 'scaleY(1.2) scaleX(1.25)', offset: 0.3 }, { transform: 'none' }], { delay: 3700, duration: 560, easing: 'ease-out', fill: 'none' });
        const early = stats.firstHour;
        const text = note(night ? 'Kuu näki sinut useammin kuin aurinko.'
            : early >= 4 && early < 7 ? `Aikaisin kirjautumisesi oli jo kello ${early}. Miksi?`
                : pick([[true, `Myöhäisin kirjautumisesi oli kello ${stats.lastHour}.`], [!stats.hours.slice(0, early).some(h => h.n), `Ennen kello ${early} Oikotie sai nukkua.`]], rand));
        root.append(el('div', 'top', title, text));
        m.fade(text, 3500);
    }
};

const type = {
    id: 'type', ms: 9000,
    build(root, m, { stats, combo }) {
        root.classList.add('type');
        const small = el('p', 'small', `Tyyppisi vuonna ${stats.year}`);
        const name = el('h1', 'name-big', stats.type.name);
        const flower = emblem(stats, serviceColors(stats, combo), combo.ink, combo.bg);
        flower.classList.add('flower');
        flower.setAttribute('aria-hidden', 'true');
        root.append(flower, small, name);
        fit(name, name.clientWidth);
        m.fade(small, 400);
        const petals = [...flower.querySelectorAll('.petal')];
        const order = stats.seed % 3;
        petals.forEach((petal, i) => {
            const turn = order === 0 ? i : order === 1 ? Math.abs(12 - i) * 2 : (i * 7) % 24;
            m.play(petal, [{ transform: 'scale(0)' }, { transform: 'none' }], { delay: 800 + turn * 55, ...BOUNCY });
        });
        m.play(flower.querySelector('.petals'), [{ transform: 'rotate(-220deg)' }, { transform: 'none' }], { delay: 600, ...SOFT, duration: 2400 });
        flower.querySelectorAll('.dot').forEach((dot, i) => m.play(dot, [{ transform: 'scale(0)' }, { transform: 'none' }], { delay: 1900 + i * 60, ...BOUNCY }));
        m.play(flower.querySelector('.heart'), [{ transform: 'scale(0) rotate(-270deg)' }, { transform: 'none' }], { delay: 500, ...BOUNCY });
        m.play(flower.querySelector('.petals'), [{ transform: 'none' }, { transform: 'rotate(30deg)' }], { delay: 3100, duration: 9000, easing: 'cubic-bezier(.3, 0, .7, 1)', fill: 'forwards' });
        m.letters(name, { delay: 2500, gap: 42, style: 'drop' });
        m.play(flower, [{ scale: 1 }, { scale: 1.07, offset: 0.3 }, { scale: 1 }], { delay: 2750, duration: 700, easing: 'ease-in-out', fill: 'none' });
        const text = note(`${stats.type.why} Kuvio on tehty sinun vuorokaudestasi: jokainen terälehti on yksi tunti.`);
        root.append(text);
        m.fade(text, 3700);
    }
};

async function drawPoster(canvas, stats, combo) {
    canvas.width = 1080;
    canvas.height = 1350;
    const c = canvas.getContext('2d');
    const flower = await emblemImage(emblem(stats, serviceColors(stats, combo), combo.ink, combo.bg));
    const title = (text, x, y, size, max = 1080 - 2 * 72) => {
        c.font = `${size}px "Dela Gothic One"`;
        while (c.measureText(text).width > max) c.font = `${size -= 2}px "Dela Gothic One"`;
        c.fillText(text, x, y);
    };
    c.fillStyle = combo.bg;
    c.fillRect(0, 0, 1080, 1350);
    c.fillStyle = combo.ink;
    c.letterSpacing = '-1.5px';
    title(`Oikotie Wrapped ${stats.year}`, 72, 142, 62);
    c.drawImage(flower, 160, 165, 760, 760);
    title(stats.type.name.replace('-', ''), 72, 1006, 86);
    const time = stats.minutes < 60 ? `${stats.minutes} min` : `${Math.floor(stats.minutes / 60)}h ${stats.minutes % 60}min`;
    const tie = stats.services[1]?.n === stats.services[0].n;
    const facts = [[String(stats.total), stats.total === 1 ? 'kirjautuminen' : 'kirjautumista'], [time, 'säästetty'], tie ? ['Tasapeli', 'kärjessä'] : [stats.services[0].name, 'ykkönen']];
    facts.forEach(([value, label], i) => {
        const x = 72 + [0, 300, 640][i];
        c.letterSpacing = '-1px';
        title(value, x, 1132, 56, [280, 320, 296][i]);
        c.letterSpacing = '0px';
        c.font = '600 32px "Familjen Grotesk"';
        c.fillText(label, x, 1180);
    });
    c.font = '600 34px "Familjen Grotesk"';
    c.fillText('oikotie.app', 72, 1284);
}

const last = {
    id: 'last', ms: 0,
    build(root, m, { stats, combo, entrance, rand, restart }) {
        root.classList.add('last');
        const title = head(pick([[true, 'Siinä oli vuotesi'], [true, 'Se oli siinä'], [true, 'Kiitos vuodesta']], rand));
        const canvas = el('canvas');
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `${stats.type.name.replace('-', '')}: ${times(stats.total)}`);
        const poster = el('div', 'poster', canvas);
        // The poster needs its own colours to stand out from the card.
        const own = combo.bg === COMBOS.yellow.bg ? COMBOS.blue : COMBOS.yellow;
        const ready = drawPoster(canvas, stats, own);
        const save = el('button', 'main', 'Tallenna kuva');
        const again = el('button', '', 'Katso uudestaan');
        save.type = again.type = 'button';
        save.onclick = async () => {
            await ready;
            canvas.toBlob(blob => {
                const link = el('a');
                link.href = URL.createObjectURL(blob);
                link.download = `oikotie-wrapped-${stats.year}.png`;
                link.click();
                setTimeout(() => URL.revokeObjectURL(link.href), 10000);
                save.textContent = 'Tallennettu';
                burst();
            }, 'image/png');
        };
        again.onclick = restart;
        const actions = el('div', 'actions', save, again);
        const text = note('Kuva tehtiin tässä selaimessa. Muut näkevät sen vain, jos jaat sen itse.');

        const burst = () => {
            const area = root.getBoundingClientRect();
            const q = poster.getBoundingClientRect();
            const [x, y] = [q.left - area.left + q.width / 2, q.top - area.top + q.height / 2];
            const u = area.height / 90;
            for (let i = 0; i < 44; i++) {
                const size = (2 + Math.random() * 3.4) * u;
                const fill = [combo.a, combo.b, combo.c, combo.ink][i % 4];
                const shape = [svg('circle', { cx: 50, cy: 50, r: 46, fill }), svg('path', { d: 'M12 8L92 50L12 92Z', fill }), svg('rect', { x: 8, y: 32, width: 84, height: 36, rx: 18, fill })][i % 3];
                const bit = svg('svg', { class: 'bit', viewBox: '0 0 100 100', width: size, height: size, 'aria-hidden': 'true' }, shape);
                root.insertBefore(bit, poster);
                const angle = Math.random() * Math.PI * 2;
                const far = (34 + Math.random() * 60) * u;
                const [dx, dy, spin] = [Math.cos(angle) * far * 1.3, Math.sin(angle) * far * 0.8 - 14 * u, Math.random() * 900 - 450];
                const frames = Array.from({ length: 13 }, (_, k) => {
                    const t = k / 12;
                    const out = 1 - (1 - t) ** 3;
                    return { transform: `translate(${x + dx * out - size / 2}px, ${y + dy * out + 120 * u * t * t * t - size / 2}px) rotate(${spin * t}deg)` };
                });
                const flight = m.play(bit, frames, { duration: 2400 + Math.random() * 900, easing: 'linear' });
                flight.onfinish = () => bit.remove();
            }
        };
        root.append(poster, title, actions, text);
        m.letters(title, { delay: 350, style: entrance });
        m.play(poster, [{ transform: 'translateY(calc(var(--u) * 110)) rotate(38deg) scale(.6)' }, { transform: 'rotate(3deg)' }], { delay: 500, ...BOUNCY, duration: 1500 });
        m.later(1050, burst);
        m.fade(actions, 1500);
        m.fade(text, 1800);
        const tilt = e => {
            if (e.pointerType === 'touch') return;
            const q = root.getBoundingClientRect();
            canvas.style.transform = `rotateY(${((e.clientX - q.left) / q.width - 0.65) * 26}deg) rotateX(${(0.5 - (e.clientY - q.top) / q.height) * 18}deg)`;
        };
        root.addEventListener('pointermove', tilt);
        canvas.style.transition = 'transform .25s ease-out';
    }
};

// A year with nothing in it has no numbers to show.
const empty = {
    id: 'empty', ms: 0,
    build(root, m, { entrance }) {
        const title = head('Tältä vuodelta ei ole kirjautumisia');
        const text = note('Wrapped laskee kirjautumiset tammikuusta marraskuuhun.');
        root.append(title, text);
        m.letters(title, { delay: 350, style: entrance });
        m.fade(text, 1500);
    }
};

export function deck(stats, rand) {
    if (!stats.total) return [intro, empty];
    const middle = [time, race, year, sky];
    for (let i = middle.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [middle[i], middle[j]] = [middle[j], middle[i]]; }
    return [intro, count, ...middle, type, last];
}
