// A small motion kit on the Web Animations API. Everything a card moves goes
// through here, so one call can pause, resume or skip the whole card.
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canSpring = CSS.supports('transition-timing-function', 'linear(0, 1)');

// A real damped spring, sampled into a CSS linear() curve.
export function spring({ bounce = 0.35, duration = 900 } = {}) {
    if (!canSpring) return { duration, easing: 'cubic-bezier(.3, 1.4, .5, 1)' };
    const zeta = 1 - bounce;
    const omega = 7 / (zeta * duration);
    const damped = omega * Math.sqrt(1 - zeta * zeta);
    const points = [];
    for (let i = 0; i <= 48; i++) {
        const t = duration * i / 48;
        const x = 1 - Math.exp(-zeta * omega * t) * (Math.cos(damped * t) + (zeta * omega / damped) * Math.sin(damped * t));
        points.push(x.toFixed(4));
    }
    points[48] = 1;
    return { duration, easing: `linear(${points.join(',')})` };
}

export const SOFT = spring({ bounce: 0.2, duration: 900 });
export const BOUNCY = spring({ bounce: 0.55, duration: 1300 });
export const SNAP = spring({ bounce: 0.38, duration: 750 });
export const OUT = { duration: 700, easing: 'cubic-bezier(.16, 1, .3, 1)' };

export function el(tag, className, ...children) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children.filter(c => c != null));
    return node;
}

export function svg(tag, attributes = {}, ...children) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    node.append(...children);
    return node;
}

export class Motion {
    constructor(root) {
        this.root = root;
        this.paused = false;
        this.ended = false;
        this.cleanups = [];
    }

    play(node, frames, { delay = 0, ...timing } = {}) {
        const options = reduced ? { duration: 1, fill: 'both' } : { delay, fill: 'both', ...SOFT, ...timing };
        const animation = node.animate(frames, options);
        if (this.paused) animation.pause();
        return animation;
    }

    // Calls draw(0..1) every frame for the length of an animation, so numbers
    // and drawings pause together with everything else.
    tick(duration, delay, draw, easing = 'linear') {
        const animation = this.play(this.root, [{ outlineOffset: '0px' }, { outlineOffset: '1px' }], { duration, delay, easing });
        const step = () => {
            if (this.ended) return;
            const p = animation.effect.getComputedTiming().progress ?? 0;
            draw(p);
            if (animation.playState !== 'finished') requestAnimationFrame(step);
            else draw(1);
        };
        step();
        return animation;
    }

    // Splits a headline into letters and brings them in one by one.
    letters(node, { delay = 0, gap = 26, style = 'rise', timing } = {}) {
        const text = node.textContent;
        node.textContent = '';
        node.setAttribute('role', 'text');
        node.setAttribute('aria-label', text.replace('-', ''));
        const styles = {
            rise: { frames: [{ transform: 'translateY(115%) rotate(9deg)' }, { transform: 'none' }], timing: SNAP },
            stretch: { frames: [{ transform: 'scaleX(0)', opacity: 0 }, { opacity: 1, offset: 0.1 }, { transform: 'none', opacity: 1 }], timing: SNAP },
            drop: { frames: [{ transform: 'translateY(-130%) rotate(-14deg)' }, { transform: 'none' }], timing: BOUNCY },
            flip: { frames: [{ transform: 'rotateX(-100deg) translateY(40%)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'none', opacity: 1 }], timing: SNAP }
        };
        const { frames, timing: own } = styles[style];
        let i = 0;
        text.split(/ |(?<=-)/).forEach((word, w) => {
            if (w) node.append(' ');
            const box = el('span', style === 'rise' || style === 'drop' ? 'word masked' : 'word');
            box.setAttribute('aria-hidden', 'true');
            for (const letter of word) {
                const span = el('span', 'letter', letter);
                box.append(span);
                this.play(span, frames, { delay: delay + i++ * gap, ...(timing || own) });
            }
            node.append(box);
        });
        return delay + i * gap;
    }

    fade(node, delay) {
        return this.play(node, [{ opacity: 0, transform: 'translateY(calc(var(--u) * 3))' }, { opacity: 1, transform: 'none' }], { delay, ...OUT });
    }

    // Rolls to a number like a mechanical counter.
    roll(node, value, { delay = 0, duration = 1900 } = {}) {
        node.classList.add('roll');
        node.setAttribute('role', 'text');
        node.setAttribute('aria-label', String(value));
        const digits = String(value).replace(/\D/g, '').split('');
        let i = -1;
        for (const digit of String(value)) {
            // The thousands separator stands still between the digits.
            if (!/\d/.test(digit)) {
                const mark = el('span', 'mark', digit);
                mark.setAttribute('aria-hidden', 'true');
                node.append(mark);
                continue;
            }
            i++;
            const turns = i + 1;
            const strip = el('span', 'strip');
            for (let n = 0; n <= turns * 10 + Number(digit); n++) strip.append(el('span', '', String(n % 10)));
            const column = el('span', 'column', el('span', 'ghost', digit), strip);
            column.setAttribute('aria-hidden', 'true');
            node.append(column);
            const last = turns * 10 + Number(digit);
            this.play(strip, [{ transform: 'none' }, { transform: `translateY(${-last}em)` }], {
                delay: delay + i * 120, duration: duration + i * 260, easing: spring({ bounce: 0.14, duration: 1000 }).easing
            });
            this.play(column, [{ opacity: 0 }, { opacity: 1 }], { delay: delay + i * 120, duration: 160 });
        }
        return delay + duration * 0.7 + digits.length * 260;
    }

    later(delay, run) {
        if (reduced) return run();
        const animation = this.play(this.root, [{ outlineOffset: '0px' }, { outlineOffset: '0px' }], { duration: 1, delay });
        animation.onfinish = () => this.ended || run();
    }

    setPaused(paused) {
        this.paused = paused;
        for (const animation of this.root.getAnimations({ subtree: true })) {
            // Pausing a finished animation would make play() start it over.
            if (paused) { if (animation.playState === 'running') animation.pause(); }
            else if (animation.playState === 'paused') animation.play();
        }
    }

    end() {
        this.ended = true;
        this.cleanups.forEach(run => run());
    }
}
