// Everyone's own flower: 24 petals for the hours of the day, long where you
// signed in the most and coloured by the service, 11 dots for the months.
// The petal shape and the turn come from the log too.
import { svg } from './motion.js';

export function emblem(stats, colors, ink, paper) {
    const root = svg('svg', { viewBox: '-100 -100 200 200', class: 'emblem', xmlns: 'http://www.w3.org/2000/svg' });
    const top = Math.max(...stats.hours.map(h => h.n), 1);
    const shape = stats.seed % 4;
    const petals = svg('g', { class: 'petals' });
    stats.hours.forEach((hour, i) => {
        const reach = 50 + 46 * Math.sqrt(hour.n / top);
        const id = stats.services.map(s => s.id).sort((a, b) => (hour[b] || 0) - (hour[a] || 0))[0];
        const fill = hour.n ? colors[id] : ink;
        const long = reach - 40;
        let part;
        if (!hour.n) part = svg('circle', { cx: 0, cy: -47, r: 1.8, fill });
        else if (shape === 0) part = svg('rect', { x: -5, y: -reach, width: 10, height: long, rx: 5, fill });
        else if (shape === 1) part = svg('path', { d: `M0 -38L-7 ${-reach + 4}Q0 ${-reach - 5} 7 ${-reach + 4}Z`, fill });
        else if (shape === 2) part = svg('path', { d: `M0 -38C-13 ${-40 - long * 0.5} -7 ${-reach} 0 ${-reach}C7 ${-reach} 13 ${-40 - long * 0.5} 0 -38Z`, fill });
        else part = svg('g', { fill }, svg('rect', { x: -2, y: -reach + 6, width: 4, height: long - 6 }), svg('circle', { cx: 0, cy: -reach + 6.5, r: 6.5 }));
        petals.append(svg('g', { transform: `rotate(${i * 15})` }, svg('g', { class: 'petal' }, part)));
    });
    const dots = svg('g', { class: 'dots' });
    const most = Math.max(...stats.monthTotals, 1);
    stats.monthTotals.slice(0, 11).forEach((n, i) => {
        const angle = (i / 11) * Math.PI * 2 - Math.PI / 2;
        dots.append(svg('circle', { class: 'dot', cx: Math.cos(angle) * 31, cy: Math.sin(angle) * 31, r: 1.4 + 4.6 * Math.sqrt(n / most), fill: ink }));
    });
    // The Oikotie mark in the middle: the long way round and the shortcut.
    const heart = svg('g', { class: 'heart' },
        svg('circle', { r: 20, fill: ink }),
        svg('path', { d: 'M0 -9.5A9.5 9.5 0 1 0 9.5 0', fill: 'none', stroke: paper, 'stroke-width': 4.4, 'stroke-linecap': 'round' }),
        svg('path', { d: 'M0 -9.5L9.5 0', stroke: colors[stats.services[0].id], 'stroke-width': 4.4, 'stroke-linecap': 'round' }));
    root.append(petals, dots, heart);
    return root;
}

export function emblemImage(node) {
    const copy = node.cloneNode(true);
    copy.setAttribute('width', 1000);
    copy.setAttribute('height', 1000);
    const image = new Image();
    return new Promise((resolve, reject) => {
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
    });
}
