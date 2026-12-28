// One ball per sign-in. They fall, bounce off the big number, pile up and
// scatter from the pointer. Plain circles and a few passes of overlap fixing.
import { reduced } from './motion.js';

export function pucks(canvas, motion, { counts, colors, obstacles, delay = 0 }) {
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio || 1, 2);
    const [W, H] = [box.width, box.height];
    canvas.width = W * scale;
    canvas.height = H * scale;
    const context = canvas.getContext('2d');
    context.scale(scale, scale);

    const all = counts.reduce((a, b) => a + b, 0);
    const r = Math.max(2.5, Math.min(H * 0.055, W * 0.05, Math.sqrt(0.17 * H * W * 0.8 / (Math.PI * all))));
    const balls = [];
    counts.forEach((n, i) => { for (let k = 0; k < n; k++) balls.push({ color: colors[i], r: r * (0.88 + 0.24 * Math.random()) }); });
    balls.sort(() => Math.random() - 0.5);
    balls.forEach((b, i) => {
        b.x = b.px = b.r + Math.random() * (W - 2 * b.r);
        b.y = b.py = -b.r * 2;
        b.at = delay / 1000 + (i / all) * 2.4;
    });
    // Where no ball fits past the number (a narrow screen) they would pile up
    // over the headline, so there they fall behind it instead.
    const walls = obstacles.map(o => {
        const q = o.getBoundingClientRect();
        // Digits don't fill their line box: use the painted height.
        return { l: q.left - box.left, r: q.right - box.left, t: q.top - box.top + q.height * 0.13, b: q.bottom - box.top - q.height * 0.13 };
    }).filter(w => W - w.r > r * 2.6);
    const pointer = { x: -1e4, y: -1e4 };
    const move = e => { pointer.x = e.clientX - box.left; pointer.y = e.clientY - box.top; };
    const leave = () => { pointer.x = -1e4; };
    addEventListener('pointermove', move);
    document.addEventListener('pointerleave', leave);
    motion.cleanups.push(() => { removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave); });

    let time = 0;
    let hopped = false;
    const cell = r * 2.4;
    function step(dt) {
        time += dt;
        const live = balls.filter(b => b.at <= time);
        const hop = !hopped && time > delay / 1000 + 5.2;
        if (hop) hopped = true;
        for (const b of live) {
            let vx = (b.x - b.px) * 0.992;
            let vy = (b.y - b.py) * 0.996;
            const dx = b.x - pointer.x;
            const dy = b.y - pointer.y;
            const d = Math.hypot(dx, dy);
            const reach = H * 0.13;
            if (d < reach && d > 0) { vx += dx / d * (reach - d) * 0.05; vy += dy / d * (reach - d) * 0.05; }
            if (hop) { vy -= H * dt * (0.5 + Math.random() * 0.75); vx += (Math.random() - 0.5) * H * dt * 0.5; }
            b.px = b.x; b.py = b.y;
            b.x += vx; b.y += vy + H * 2.1 * dt * dt;
        }
        for (let pass = 0; pass < 4; pass++) {
            const grid = new Map();
            for (const b of live) {
                const key = Math.floor(b.x / cell) * 4096 + Math.floor(b.y / cell);
                if (grid.has(key)) grid.get(key).push(b); else grid.set(key, [b]);
            }
            for (const a of live) {
                const gx = Math.floor(a.x / cell);
                const gy = Math.floor(a.y / cell);
                for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
                    for (const b of grid.get((gx + i) * 4096 + gy + j) || []) {
                        if (a === b) continue;
                        const dx = b.x - a.x;
                        const dy = b.y - a.y;
                        const d = Math.hypot(dx, dy) || 0.01;
                        const over = a.r + b.r - d;
                        if (over <= 0) continue;
                        const push = over * 0.25 / d;
                        a.x -= dx * push; a.y -= dy * push;
                        b.x += dx * push; b.y += dy * push;
                    }
                }
            }
            for (const b of live) {
                for (const w of walls) {
                    const nx = Math.max(w.l, Math.min(b.x, w.r));
                    const ny = Math.max(w.t, Math.min(b.y, w.b));
                    const dx = b.x - nx;
                    const dy = b.y - ny;
                    const d = Math.hypot(dx, dy);
                    if (d >= b.r) continue;
                    if (d > 0) {
                        b.x += dx / d * (b.r - d); b.y += dy / d * (b.r - d);
                        // Nothing rests on the number: it slides off towards the open side.
                        if (dy < 0) b.x += b.r * 0.02;
                    } else b.y = w.t - b.r;
                }
                if (b.x < b.r) b.x = b.r;
                if (b.x > W - b.r) b.x = W - b.r;
                if (b.y > H - b.r) { b.y = H - b.r; b.px += (b.x - b.px) * 0.1; }
            }
        }
    }
    function draw() {
        context.clearRect(0, 0, W, H);
        for (const b of balls) {
            if (b.at > time) continue;
            context.fillStyle = b.color;
            context.beginPath();
            context.arc(b.x, b.y, b.r, 0, 7);
            context.fill();
        }
    }
    if (reduced) {
        hopped = true;
        // Settled a slice at a time, so a full year doesn't freeze the page.
        let left = 900;
        const settle = () => {
            const until = performance.now() + 12;
            while (left && performance.now() < until) { step(1 / 120); left--; }
            if (motion.ended) return;
            if (left) requestAnimationFrame(settle); else draw();
        };
        return settle();
    }
    let last = performance.now();
    let rest = 0;
    requestAnimationFrame(function frame(now) {
        if (motion.ended) return;
        rest = motion.paused ? 0 : Math.min(rest + (now - last) / 1000, 0.05);
        last = now;
        while (rest >= 1 / 120) { step(1 / 120); rest -= 1 / 120; }
        draw();
        requestAnimationFrame(frame);
    });
}
