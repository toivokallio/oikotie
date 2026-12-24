// Plays the cards one after another, with a coloured wipe between them.
import { COMBOS, ORDERS, deck } from './cards.js';
import { Motion, el, reduced, svg } from './motion.js';
import { random } from './stats.js';
import { TEXTS } from './text.js';

const ease = t => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
const sample = draw => Array.from({ length: 25 }, (_, i) => ({ clipPath: draw(i / 24) }));
const pct = points => `polygon(${points.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(',')})`;
const WIPES = {
    circle: rand => { const [x, y] = [[0, 100], [100, 100], [50, 110], [100, 0]][Math.floor(rand() * 4)]; return sample(t => `circle(${(ease(t) * 155).toFixed(2)}% at ${x}% ${y}%)`); },
    arrow: () => sample(t => { const x = -45 + ease(t) * 146; return pct([[-60, 0], [x, 0], [x + 40, 50], [x, 100], [-60, 100]]); }),
    stairs: rand => {
        const up = rand() < 0.5;
        return sample(t => {
            const points = [];
            for (let i = 0; i < 7; i++) {
                const p = ease(Math.max(0, Math.min(1, t * 1.6 - (up ? i : 6 - i) * 0.1)));
                points.push([i * 100 / 7 - 0.1, 100 - p * 100.5], [(i + 1) * 100 / 7 + 0.1, 100 - p * 100.5]);
            }
            return pct([[-1, 101], ...points, [101, 101]]);
        });
    },
    triangle: () => sample(t => {
        const [r, turn] = [ease(t) * 165, -2.4 * (1 - t)];
        return pct([0, 1, 2].map(k => [50 + Math.cos(turn + k * 2.0944) * r, 50 + Math.sin(turn + k * 2.0944) * r]));
    })
};
const ICONS = { back: 'M15 4L7 12L15 20Z', pause: 'M6 5h4v14H6zM14 5h4v14h-4z', play: 'M7 4L20 12L7 20Z', next: 'M9 4L17 12L9 20Z' };
const icon = name => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: ICONS[name] }));

export function play(stage, stats, { lang = 'fi', start = 0 } = {}) {
    const t = TEXTS[lang];
    const rand = random(stats.seed);
    const cards = deck(stats, rand);
    const order = ORDERS[Math.floor(rand() * ORDERS.length)];
    let colour = 0;
    const plan = cards.map((card, i) => ({
        card,
        combo: card.id === 'race' ? COMBOS.navy : card.ownColors ? COMBOS.navy : COMBOS[order[card.id === 'type' ? 5 : card.id === 'last' ? 6 : colour++]],
        wipe: ['circle', 'arrow', 'stairs', 'triangle'][(i + stats.seed) % 4],
        entrance: ['rise', 'stretch', 'flip', 'drop'][(i + (stats.seed >>> 3)) % 4],
        seed: Math.floor(rand() * 2 ** 32)
    }));

    let index = -1;
    let current = null;
    let paused = false;
    let clock = null;
    let stale = false;
    const segments = cards.map(() => el('b'));
    const button = (name, label, run) => {
        const node = el('button', '', icon(name));
        node.type = 'button';
        node.setAttribute('aria-label', label);
        node.onclick = e => { e.stopPropagation(); run(); };
        return node;
    };
    const toggle = button('pause', t.play.pause, () => setPaused(!paused));
    const back = button('back', t.play.back, () => go(index - 1));
    const next = button('next', t.play.next, () => go(index + 1));
    const controls = el('div', 'player', el('div', 'segments', ...segments.map(b => el('i', '', b))), back, toggle, next);
    stage.replaceChildren(controls);

    function setPaused(value) {
        paused = value;
        toggle.replaceChildren(icon(paused ? 'play' : 'pause'));
        toggle.setAttribute('aria-label', paused ? t.play.resume : t.play.pause);
        apply(paused);
        if (!paused && stale) rebuild();
    }
    function apply(stop) {
        current?.motion.setPaused(stop);
        if (clock && clock.playState !== 'finished') { if (stop) clock.pause(); else clock.play(); }
    }

    function go(to, first = false) {
        if (to < 0) to = 0;
        if (to >= cards.length || (to === index && to !== 0)) return;
        stale = false;
        if (paused) setPaused(false);
        const { card, combo, wipe, entrance, seed } = plan[to];
        const old = current;
        const root = el('section', 'card');
        const mine = random(seed);
        const sheets = first || reduced ? [] : [combo.a, combo.b].map(color => { const s = el('div', 'sheet'); s.style.background = color; return s; });
        stage.querySelectorAll('.sheet').forEach(s => s.remove());
        stage.append(...sheets, root);
        for (const node of [root, stage]) { node.style.setProperty('--bg', combo.bg); node.style.setProperty('--ink', combo.ink); }
        const motion = new Motion(root);
        index = to;
        back.disabled = to === 0;
        next.disabled = toggle.disabled = to === cards.length - 1;
        current = { root, motion };
        card.build(root, motion, { stats, t, combo, entrance, rand: mine, restart: () => go(0) });
        if (!first && !reduced) {
            const frames = WIPES[wipe](mine);
            [...sheets, root].forEach((layer, i) => {
                const a = layer.animate(frames, { duration: 760, delay: i * 95, fill: 'both', easing: 'linear' });
                if (layer === root) a.onfinish = () => { a.cancel(); clear(); };
            });
        }
        // The card under the wipe stays until it is covered.
        const clear = () => { sheets.forEach(s => s.remove()); old?.motion.end(); old?.root.remove(); };
        if (first || reduced) clear();
        clock?.cancel();
        segments.forEach((b, i) => { b.style.transform = i < to ? 'scaleX(1)' : 'scaleX(0)'; });
        clock = null;
        if (card.ms && !reduced) {
            clock = segments[to].animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: card.ms, fill: 'forwards' });
            clock.onfinish = () => go(index + 1);
        } else segments[to].style.transform = 'scaleX(1)';
    }

    const click = e => {
        if (e.target.closest('button')) return;
        const box = stage.getBoundingClientRect();
        go(index + ((e.clientX - box.left) / box.width < 0.3 ? -1 : 1));
    };
    const key = e => {
        if (e.key === 'ArrowRight') go(index + 1);
        else if (e.key === 'ArrowLeft') go(index - 1);
        else if (e.key === ' ' && !toggle.disabled && !e.target.closest('button')) { e.preventDefault(); setPaused(!paused); }
    };
    const hide = () => { if (!paused) apply(document.hidden); };
    // Scenes are measured when built, so a new window size builds the card again.
    let timer;
    // A paused card is left as it is and built again when it carries on.
    const rebuild = () => { const at = index; index = -1; go(at, true); };
    const resize = () => { clearTimeout(timer); timer = setTimeout(() => { if (paused) stale = true; else rebuild(); }, 200); };
    stage.addEventListener('click', click);
    addEventListener('keydown', key);
    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', hide);
    go(Math.max(0, Math.min(cards.length - 1, start)), true);
    return {
        ids: cards.map(c => c.id),
        go,
        stop() {
            clock?.cancel();
            clearTimeout(timer);
            current?.motion.end();
            stage.removeEventListener('click', click);
            removeEventListener('keydown', key);
            removeEventListener('resize', resize);
            document.removeEventListener('visibilitychange', hide);
        }
    };
}
