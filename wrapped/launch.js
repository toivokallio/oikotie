// The demo runs the real popup page and adds the Wrapped button to it.
import { el, svg } from './motion.js';

const $ = id => document.getElementById(id);
const school = { schoolName: 'Otaniemen lukio', adfsDomain: 'sts.edu.espoo.fi', schoolSupported: true, novaRole: 'student', studeoLevel: 'secondary' };
const popup = $('popup');
// Once Wrapped has been opened, the "1" is gone for good and the box is small.
let opened = false;

function banner(page) {
    const link = page.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/wrapped/launch-banner.css';
    page.head.append(link);
    const arrows = svg('svg', { viewBox: '0 0 156 60', 'aria-hidden': 'true' });
    ['#ffd84d', '#ff5436', '#fdc0db'].forEach((fill, i) => arrows.append(
        svg('path', { d: `M${6 + i * 46} 6V54L${50 + i * 46} 30Z`, fill, stroke: fill, 'stroke-width': 7, 'stroke-linejoin': 'round' })));
    const title = el('b', '', opened ? 'Wrapped 2027' : 'Vuotesi 2027');
    const button = el('button', `wrapped-banner${opened ? ' is-small' : ''}`, title, ...(opened ? [] : [el('span', '', 'Katso Wrapped')]), arrows);
    button.type = 'button';
    if (opened) button.setAttribute('aria-label', 'Katso Wrapped 2027 uudelleen');
    button.addEventListener('click', openWrapped);
    page.querySelector('.bar').after(button);
}

// The preview address forbids framing its pages, so the page is fetched and
// written into the frame instead.
async function embed(frame, path) {
    const html = await (await fetch(path)).text();
    frame.srcdoc = html.replace('<head>', `<head><base href="${path}">`);
}

popup.addEventListener('load', () => {
    if (!popup.contentDocument?.querySelector('.bar')) return;
    banner(popup.contentDocument);
    const fit = () => { popup.style.height = `${popup.contentDocument.body.offsetHeight + 2}px`; };
    new ResizeObserver(fit).observe(popup.contentDocument.body);
    fit();
});

function showPopup(open) {
    popup.hidden = !open;
    $('icon').setAttribute('aria-expanded', String(open));
    if (open) {
        // The popup page reads this through dev/shim.js.
        localStorage.setItem('oikotie-preview-storage', JSON.stringify({ sync: school, local: { signIns: { count: 216, last: {} } } }));
        embed(popup, '/ui/popup.html');
    }
}

function show(tab) {
    const wrapped = tab === 'wrapped';
    $('wrapped').hidden = !wrapped;
    $('hint').hidden = wrapped;
    $('tabWrapped').classList.toggle('is-on', wrapped);
    $('tabPage').classList.toggle('is-on', !wrapped);
    $('address').textContent = wrapped ? 'Oikotie (selainlaajennus)' : 'Hae tai kirjoita osoite';
    showPopup(false);
}

function openWrapped() {
    opened = true;
    $('badge').hidden = true;
    $('tabWrapped').hidden = false;
    embed($('wrapped'), '/wrapped/index.html');
    show('wrapped');
}

$('icon').addEventListener('click', () => showPopup(popup.hidden));
$('tabPage').addEventListener('click', () => show('page'));
$('tabWrapped').addEventListener('click', () => show('wrapped'));
