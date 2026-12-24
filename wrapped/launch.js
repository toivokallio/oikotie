// How Wrapped turns up on 1 December: the real popup and the real page, in a
// pretend browser with a pretend date and a made-up year.
import { PEOPLE, YEAR, makeLog } from './people.js';

const $ = id => document.getElementById(id);
const KEY = 'oikotie-preview-storage';
const popup = $('popup');
const lang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'fi';

// The popup and Wrapped read this through dev/shim.js.
const log = makeLog(PEOPLE[0]);
localStorage.setItem(KEY, JSON.stringify({
    now: `${YEAR}-12-01T09:00`,
    sync: { schoolName: 'Otaniemen lukio', adfsDomain: 'sts.edu.espoo.fi', schoolSupported: true, novaRole: 'student', studeoLevel: 'secondary', language: lang },
    local: { signIns: { count: PEOPLE[0].total, last: {}, log }, milestoneSeen: 100 }
}));
addEventListener('pagehide', () => localStorage.removeItem(KEY));

// The preview address forbids framing its pages, so the page is fetched and
// written into the frame instead.
async function embed(frame, path) {
    const html = await (await fetch(path)).text();
    frame.srcdoc = html.replace(/(href|src)="(?![/#])([^"]+)"/g, (_, name, file) => `${name}="${new URL(file, location.origin + path).pathname}"`);
}

popup.addEventListener('load', () => {
    const page = popup.contentDocument;
    if (!page?.querySelector('.bar')) return;
    popup.contentWindow.chrome.tabs.create = async () => openWrapped();
    const fit = () => { popup.style.height = `${page.body.offsetHeight + 2}px`; };
    new ResizeObserver(fit).observe(page.body);
    fit();
});

function showPopup(open) {
    popup.hidden = !open;
    $('icon').setAttribute('aria-expanded', String(open));
    if (open) embed(popup, '/ui/popup.html');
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
    $('badge').hidden = true;
    $('tabWrapped').hidden = false;
    embed($('wrapped'), '/ui/wrapped/index.html');
    show('wrapped');
}

$('icon').addEventListener('click', () => showPopup(popup.hidden));
$('tabPage').addEventListener('click', () => show('page'));
$('tabWrapped').addEventListener('click', () => show('wrapped'));
