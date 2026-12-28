// A short celebration in the popup after 100, 500, 1000 and then every 1000
// sign-ins: a coloured card grows out of the tally, one dot per sign-in, the
// number counts up. It stays until pressed, then shrinks back. Shown once each,
// on this device.
(function () {
    'use strict';

    // [background, dots, text]
    const LOOKS = {
        100: ['#fdc0db', '#ff5436', '#1c1311'],
        500: ['#ffd84d', '#2236d4', '#1c1311'],
        1000: ['#2236d4', '#ffd84d', '#ffffff']
    };
    const FILL_MS = 1500;
    const HINT_MS = 5000;

    const node = (tag, className, text = '') => {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = text;
        return element;
    };

    // Full rows only, so the block has straight edges: of the numbers that
    // divide `total`, the one closest to evenly spaced dots.
    function grid(total, width, height) {
        const ideal = Math.sqrt(total * width / height);
        let columns = 1;
        for (let i = 1; i <= total; i++) {
            if (total % i === 0 && Math.abs(Math.log(i / ideal)) < Math.abs(Math.log(columns / ideal))) columns = i;
        }
        return { columns, rows: total / columns };
    }

    function drawDots(canvas, total, color) {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        const scale = window.devicePixelRatio || 1;
        canvas.width = width * scale;
        canvas.height = height * scale;
        const context = canvas.getContext('2d');
        context.scale(scale, scale);
        context.fillStyle = color;
        const { columns, rows } = grid(total, width, height);
        const radius = Math.min(width / columns, height / rows) * 0.37;
        const stepX = (width - 2 * radius) / (columns - 1);
        const stepY = (height - 2 * radius) / (rows - 1);
        const dots = Array.from({ length: total }, (_, i) => {
            const column = i % columns;
            const row = rows - 1 - Math.floor(i / columns);
            // A wave from the bottom corner the card came from.
            const wave = (column / columns + (rows - 1 - row) / rows) / 2;
            return { x: radius + column * stepX, y: radius + row * stepY, at: wave * 0.72 };
        });
        return (progress) => {
            context.clearRect(0, 0, width, height);
            context.beginPath();
            for (const dot of dots) {
                const age = Math.min(1, Math.max(0, (progress - dot.at) / 0.28));
                if (!age) continue;
                // Past its size and back, rising the last bit into place. Rounding can
                // put a dot that has only just started below zero, which arc() refuses.
                const pop = Math.max(0, 1 + 2.2 * (age - 1) ** 3 + 1.2 * (age - 1) ** 2);
                const y = Math.min(dot.y + (1 - age) ** 2 * 26, height - radius * pop);
                context.moveTo(dot.x + radius * pop, y);
                context.arc(dot.x, y, radius * pop, 0, Math.PI * 2);
            }
            context.fill();
        };
    }

    function play({ total, count, title, note, hint, origin }) {
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const look = LOOKS[Math.min(total, 1000)];
        const card = node('button', 'milestone');
        card.type = 'button';
        card.style.setProperty('--card', look[0]);
        card.style.setProperty('--ink', look[2]);
        const number = node('strong', 'milestone-number', count(total));
        const canvas = node('canvas', 'milestone-dots');
        canvas.setAttribute('aria-hidden', 'true');
        const words = node('span', 'milestone-words');
        words.append(number, node('span', 'milestone-title', title), node('span', 'milestone-note', note));
        card.setAttribute('aria-label', `${count(total)} ${title}. ${note}. ${hint}`);
        const tip = node('span', 'milestone-hint', hint);
        card.append(words, canvas, tip);
        // Nothing under the card can be reached until it is gone.
        const covered = [...document.body.children].filter((element) => !element.inert);
        covered.forEach((element) => { element.inert = true; });
        document.body.append(card);
        card.focus({ preventScroll: true });
        number.style.setProperty('--digits', count(total).length);

        const box = card.getBoundingClientRect();
        const from = origin.getBoundingClientRect();
        const at = `${from.left - box.left + 24}px ${from.top - box.top + from.height / 2}px`;
        const far = Math.hypot(box.width, box.height);
        const draw = drawDots(canvas, total, look[1]);
        const timers = [];
        let closing = false;

        const close = () => {
            if (closing) return;
            closing = true;
            timers.forEach(clearTimeout);
            document.removeEventListener('keydown', onKey, true);
            covered.forEach((element) => { element.inert = false; });
            const away = card.animate(
                still ? { opacity: [1, 0] } : { clipPath: [`circle(${far}px at ${at})`, `circle(0px at ${at})`] },
                { duration: still ? 160 : 460, easing: 'cubic-bezier(.6, 0, .8, .3)', fill: 'forwards' });
            away.onfinish = () => {
                card.remove();
                if (!still) origin.animate({ transform: ['scale(1)', 'scale(1.06)', 'scale(1)'] }, { duration: 320, easing: 'ease-out' });
            };
        };
        const onKey = (event) => {
            event.preventDefault();
            close();
        };
        card.addEventListener('click', close);
        document.addEventListener('keydown', onKey, true);
        timers.push(setTimeout(() => tip.classList.add('is-shown'), HINT_MS));

        if (still) {
            draw(1);
            return;
        }
        card.animate({ clipPath: [`circle(0px at ${at})`, `circle(${far}px at ${at})`] },
            { duration: 620, easing: 'cubic-bezier(.2, .7, .2, 1)', fill: 'backwards' });
        number.animate([
            { transform: 'translateY(40px) scale(.4) rotate(-7deg)', opacity: 0 },
            { transform: 'translateY(-4px) scale(1.1) rotate(2deg)', opacity: 1, offset: 0.55 },
            { transform: 'scale(.97) rotate(-.6deg)', offset: 0.78 },
            { transform: 'none' }
        ], { duration: 760, delay: 200, easing: 'ease-out', fill: 'backwards' });
        words.querySelectorAll('.milestone-title, .milestone-note').forEach((line, i) => line.animate(
            { transform: ['translateY(14px)', 'none'], opacity: [0, 1] },
            { duration: 420, delay: 620 + i * 110, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' }));

        const started = performance.now() + 260;
        const frame = (now) => {
            if (closing) return;
            const progress = Math.min(1, Math.max(0, (now - started) / FILL_MS));
            draw(progress);
            number.textContent = count(Math.round(total * (1 - (1 - progress) ** 3)));
            if (progress < 1) {
                requestAnimationFrame(frame);
            } else {
                number.animate({ transform: ['scale(1)', 'scale(1.09)', 'scale(1)'] }, { duration: 340, easing: 'ease-out' });
            }
        };
        requestAnimationFrame(frame);
    }

    globalThis.OikotieMilestone = Object.freeze({ play });
})();
