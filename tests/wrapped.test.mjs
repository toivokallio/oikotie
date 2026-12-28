// The yearly Wrapped: that it comes on 1 December and goes on 1 January by
// itself, every year, and that every card fits, in both languages.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { launchBrowser, ROOT } from './harness.mjs';
import { PEOPLE, makeLog } from '../wrapped/people.js';
import { duration, summarise } from '../ui/wrapped/stats.js';
import { TEXTS } from '../ui/wrapped/text.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const source = (file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8');
const [background, registry] = [await source('background.js'), await source('scripts/services.js')];
const YEARS = [2027, 2028, 2029, 2030];
const at = (text) => new Date(text).getTime();

function clock(start) {
    const state = { now: at(start) };
    state.Date = class extends Date {
        constructor(...args) { if (args.length) super(...args); else super(state.now); }
        static now() { return state.now; }
    };
    return state;
}

// The background script as the browser runs it: `start` is a fresh start with
// the storage kept, which is what waking up after a sleep is.
function extension(time, local = {}) {
    const self = { local, badge: null, allowed: true, time: clock(time) };
    const events = () => { const list = []; return { list, addListener: (fn) => list.push(fn), fire: (...args) => list.forEach((fn) => fn(...args)) }; };
    self.start = async () => {
        const on = self.on = { tab: events(), storage: events(), message: events(), install: events(), startup: events() };
        const get = (area) => async (defaults) => structuredClone({ ...defaults, ...area });
        vm.runInNewContext(background, {
            console, setTimeout, structuredClone, Date: self.time.Date,
            chrome: {
                storage: {
                    sync: { get: get({}) },
                    local: { get: get(local), set: async (values) => { Object.assign(local, structuredClone(values)); on.storage.fire(values, 'local'); } },
                    onChanged: on.storage
                },
                action: { setBadgeText: async ({ text }) => { self.badge = text; }, setBadgeBackgroundColor: async () => {} },
                permissions: { onAdded: events(), onRemoved: events(), contains: async () => self.allowed },
                scripting: { getRegisteredContentScripts: async () => [], unregisterContentScripts: async () => {} },
                tabs: { onActivated: on.tab },
                runtime: { getManifest: () => ({}), onInstalled: on.install, onStartup: on.startup, onMessage: on.message }
            }
        });
        await wait(5);
    };
    self.go = async (text) => { self.time.now = at(text); };
    self.switchTab = async () => { self.on.tab.fire({}); await wait(5); };
    self.signIn = async (service = 'nova') => { await new Promise((resolve) => self.on.message.fire({ action: 'countSignIn', serviceId: service }, {}, resolve)); await wait(5); };
    self.set = async (values) => { Object.assign(local, values); self.on.storage.fire(values, 'local'); await wait(5); };
    return self;
}
const signIns = (log, count = 216) => ({ count, last: {}, log });

// ---- One browser, four years, nobody touching Oikotie itself
{
    const e = extension('2027-01-01T00:30');
    await e.start();
    for (const year of YEARS) {
        // A sign-in every third day, and on the first and last hour of the year.
        for (let day = 0; day < 365; day += 3) {
            e.time.now = new Date(year, 0, 1 + day, day ? 8 : 0, 40).getTime();
            if (new Date(e.time.now).getMonth() === 11) break;
            if (day % 30 === 0) await e.start();
            await e.signIn(['nova', 'kampus', 'studeo'][day % 3]);
        }
        const total = summarise(e.local.signIns.log, year).total;
        assert.equal(total, 112, `${year}: the whole year is in the log`);
        await e.go(`${year}-11-30T23:58`);
        e.local.milestoneSeen = 1e6;
        await e.start();
        await e.switchTab();
        assert.equal(e.badge, '', `${year}: nothing on 30 November`);
        await e.go(`${year}-12-01T00:01`);
        await e.switchTab();
        assert.equal(e.badge, '1', `${year}: a tab switch on 1 December turns it on`);
        await e.go(`${year}-12-31T23:59`);
        await e.signIn();
        assert.equal(e.badge, '1', `${year}: still there on 31 December`);
        assert.equal(summarise(e.local.signIns.log, year).total, total, `${year}: 1 January is still in the log on 31 December`);
        if (year % 2) {
            await e.set({ wrappedSeen: year });
            assert.equal(e.badge, '', `${year}: opened, so the "1" goes`);
        }
        await e.go(`${year + 1}-01-01T00:00`);
        await e.switchTab();
        assert.equal(e.badge, '', `${year}: gone on 1 January`);
    }
    console.log('PASS  four years in a row, by itself: on 1 December, gone 1 January');
}

// ---- What else turns it on, and what comes before what
{
    const log = makeLog(PEOPLE[0], 2028);
    const e = extension('2028-12-05T09:00', { signIns: signIns(log), milestoneSeen: 100 });
    await e.start();
    assert.equal(e.badge, '1', 'the browser starting, or the script waking up');
    await e.set({ signIns: signIns(log, 500) });
    assert.equal(e.badge, '1', 'before a milestone');
    e.allowed = false;
    await e.start();
    assert.equal(e.badge, '!', 'missing access comes first');
    e.allowed = true;
    await e.set({ wrappedSeen: 2028 });
    assert.equal(e.badge, '500', 'the milestone shows after Wrapped');
    await e.set({ wrappedSeen: 2027 });
    assert.equal(e.badge, '1', 'last year\'s does not count as opened');
    const summer = extension('2028-07-01T09:00', { signIns: signIns(log), milestoneSeen: 100 });
    await summer.start();
    assert.equal(summer.on.tab.list.length, 0, 'tab switches wake nothing in the summer');
    console.log('PASS  the icon: access first, then Wrapped, then milestones');
}

// ---- Enough sign-ins, and damaged logs; both copies of the rule agree
{
    const [page, worker] = [{}, {}].map((extra) => ({ ...extra, console, setTimeout }));
    vm.runInNewContext(registry, page);
    const e = extension('2027-06-01T09:00');
    await e.start();
    const event = { addListener() {} };
    worker.chrome = { storage: {}, permissions: { onAdded: event, onRemoved: event }, runtime: { onInstalled: event, onMessage: event } };
    worker.console = { error() {} };
    vm.runInNewContext(background, worker);
    const few = (n, key = '2027-03-04T09') => ({ [key]: { nova: n } });
    const cases = [
        [few(4), 0], [few(5), 2027], [few(50, '2027-12-01T09'), 0], [few(50, '2026-12-31T09'), 0], [few(50, '2028-01-01T09'), 0],
        [{ '2027-01-01T00': { nova: 2, kampus: 2 }, '2027-11-30T23': { studeo: 1 } }, 2027],
        [null, 0], [undefined, 0], ['junk', 0], [[1, 2], 0], [{ '2027-03-04T09': null, x: 1 }, 0],
        [{ '2027-03-04T09': { nova: '9', kampus: -9, studeo: 1e99, other: 50 } }, 0]
    ];
    for (const [log, expected] of cases) {
        for (const [day, year] of [['2027-12-01T00:00', expected], ['2027-12-31T23:59', expected], ['2027-11-30T23:59', 0], ['2028-01-01T00:00', 0]]) {
            for (const rule of [page.OikotieServices.wrappedYear, worker.wrappedYear]) assert.equal(rule(log, new Date(day)), year, `${JSON.stringify(log)} on ${day}`);
        }
        summarise(log, 2027);
    }
    assert.equal(summarise(few(5), 2027).total, 5);
    console.log('PASS  five sign-ins are enough, a damaged log is not');
}

// ---- Times and large numbers
assert.deepEqual([36, 60, 83].map(duration), [[[36, 'min']], [[1, 'h']], [[1, 'h'], [23, 'min']]], 'a full hour has no "0 min"');
assert.deepEqual([TEXTS.fi.number(2916), TEXTS.en.number(2916)], ['2\u00a0916', '2,916'], 'thousands are separated');

// ---- Both languages say the same things
{
    const shape = (value) => typeof value === 'object' ? (Array.isArray(value) ? value.length : Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]))) : typeof value;
    assert.deepEqual(shape(TEXTS.en), shape(TEXTS.fi));
    const stats = summarise(makeLog(PEOPLE[0]), 2027);
    for (const name of ['countHead', 'countNote', 'timeHead', 'timeNote', 'lastHead']) assert.equal(TEXTS.en[name](stats).length, TEXTS.fi[name](stats).length, name);
}

// ---- In a browser
const PORT = 3988;
const server = spawn(process.execPath, ['dev/serve.mjs', '--port', String(PORT)], { cwd: ROOT });
process.on('exit', () => server.kill());
await once(server.stdout, 'data');
const browser = await launchBrowser();
const school = { schoolName: 'Otaniemen lukio', adfsDomain: 'sts.edu.espoo.fi', schoolSupported: true };

async function open(path, { now, local, sync = {}, width = 320, height = 640 }) {
    const page = await (await browser.createBrowserContext()).newPage();
    page.errors = [];
    page.outside = [];
    page.on('pageerror', (error) => page.errors.push(error.message));
    page.on('request', (request) => { if (!/^(data|blob):/.test(request.url()) && !request.url().startsWith(`http://localhost:${PORT}/`)) page.outside.push(request.url()); });
    page.on('request', (request) => { if (request.method() !== 'GET') page.outside.push(request.method()); });
    await page.setViewport({ width, height });
    await page.evaluateOnNewDocument((all) => { if (!localStorage.length) localStorage.setItem('oikotie-preview-storage', all); }, JSON.stringify({ now, local, sync: { ...school, ...sync } }));
    await page.goto(`http://localhost:${PORT}${path}`);
    await wait(900);
    return page;
}

try {
    const popups = [];
    for (const year of YEARS) {
        const local = { signIns: signIns(makeLog(PEOPLE[3], year), 100), milestoneSeen: 0 };
        popups.push(
            [`${year}-11-30T23:59`, local, 'none'], [`${year}-12-01T00:01`, local, 'big'], [`${year}-12-31T23:58`, local, 'big'],
            [`${year}-12-10T12:00`, { ...local, wrappedSeen: year }, 'small'], [`${year}-12-10T12:00`, { ...local, wrappedSeen: year - 1 }, 'big'],
            [`${year + 1}-01-01T00:00`, local, 'none']);
    }
    popups.push(['2027-12-05T12:00', { signIns: signIns({ '2027-03-04T09': { nova: 4 } }, 4) }, 'none'], ['2027-12-05T12:00', { signIns: { count: 9, log: 'junk' } }, 'none']);
    await Promise.all(Array.from({ length: 6 }, async () => {
        for (let next; (next = popups.shift());) {
            const [now, local, expected] = next;
            for (const language of ['fi', 'en']) {
                const page = await open('/ui/popup.html', { now, local, sync: { language } });
                const seen = await page.evaluate(() => {
                    const box = document.getElementById('wrapped');
                    return {
                        box: !box.offsetHeight ? 'none' : box.classList.contains('is-small') ? 'small' : 'big',
                        text: box.innerText, milestone: Boolean(document.querySelector('.milestone-number')),
                        wide: document.documentElement.scrollWidth > innerWidth,
                        covered: Boolean(box.offsetHeight) && (() => {
                            const art = box.querySelector('svg').getBoundingClientRect();
                            return [...box.querySelectorAll('b, span')].some((e) => {
                                const r = e.getBoundingClientRect();
                                return r.width && r.right > art.left && r.bottom > art.top && r.top < art.bottom;
                            });
                        })()
                    };
                });
                assert.equal(seen.box, expected, `popup on ${now}`);
                assert.equal(seen.milestone, local.signIns.count === 100 && expected !== 'big', `the milestone waits for Wrapped, ${now}`);
                assert.equal(seen.wide, false);
                assert.equal(seen.covered, false, `the triangles cover the words, ${language} ${expected}`);
                if (expected === 'big') assert.match(seen.text, language === 'en' ? /^Your 20\d\d\s+Watch Wrapped/ : /^Vuotesi 20\d\d\s+Katso Wrapped/);
                assert.deepEqual(page.errors, []);
                await page.browserContext().close();
            }
        }
    }));
    console.log('PASS  the popup: big box, small once opened, only in December');

    // The panel on the sign-in pages: at most five sign-ins, one note at a time.
    const december = (n) => ({ ...makeLog(PEOPLE[0], 2027), ...(n ? { '2027-12-01T08': { nova: n } } : {}) });
    for (const [now, local, expected] of [
        ['2027-11-30T09:00', { signIns: signIns(december(0)), milestoneSeen: 100 }, null],
        ['2027-12-01T09:00', { signIns: signIns(december(0)), milestoneSeen: 100 }, /^Wrapped 2027 on täällä!/],
        ['2027-12-02T09:00', { signIns: signIns(december(4), 500), milestoneSeen: 100 }, /^Wrapped 2027 on täällä!/],
        ['2027-12-02T09:00', { signIns: signIns(december(5), 500), milestoneSeen: 100 }, null],
        ['2027-12-02T09:00', { signIns: signIns(december(5), 500), milestoneSeen: 100, wrappedSeen: 2027 }, /^500 kirjautumista/]
    ]) {
        const page = await (await browser.createBrowserContext()).newPage();
        await page.evaluateOnNewDocument((all) => localStorage.setItem('oikotie-preview-storage', all), JSON.stringify({ now, sync: {}, local }));
        await page.goto(`http://localhost:${PORT}/dev/overlay.html`);
        await wait(500);
        const notes = await page.evaluate(() => [...document.querySelector('#oikotie-autologin-overlay').shadowRoot.querySelectorAll('.party')].map((n) => n.textContent));
        assert.equal(notes.length, expected ? 1 : 0, `panel on ${now}`);
        if (expected) assert.match(notes[0], expected);
        await page.browserContext().close();
    }
    console.log('PASS  the sign-in panel tells about it for five sign-ins');

    // The page itself: the right year, seen once opened, nothing sent.
    for (const [now, year, language] of [['2027-12-01T09:00', 2027, 'fi'], ['2030-12-31T23:50', 2030, 'en'], ['2029-01-02T09:00', 2028, 'fi']]) {
        const page = await open('/ui/wrapped/index.html', { now, local: { signIns: signIns(makeLog(PEOPLE[1], year)) }, sync: { language }, width: 1280, height: 720 });
        await page.waitForSelector('.head', { timeout: 8000 });
        await wait(100);
        const seen = await page.evaluate(async () => ({ title: document.title, lang: document.documentElement.lang, head: document.querySelector('.head').ariaLabel, seen: (await chrome.storage.local.get({ wrappedSeen: 0 })).wrappedSeen }));
        assert.deepEqual(seen, { title: `Oikotie Wrapped ${year}`, lang: language, head: `Oikotie Wrapped ${year}`, seen: year });
        for (let i = 0; i < 7; i++) { await page.keyboard.press('ArrowRight'); await wait(150); }
        await wait(1200);
        assert.equal(await page.evaluate(() => document.querySelector('.actions .main').textContent), language === 'en' ? 'Save the picture' : 'Tallenna kuva');
        assert.deepEqual([page.errors, page.outside], [[], []]);
        await page.browserContext().close();
    }
    const broken = await open('/ui/wrapped/index.html', { now: '2027-12-01T09:00', local: { signIns: { log: 'junk' } } });
    assert.deepEqual(broken.errors, []);
    await broken.browserContext().close();
    console.log('PASS  the page shows the right year and asks the network for nothing');

    // Every card, in its finished state: on the screen and not over each other.
    const year = 2028;
    const logs = [...PEOPLE.map((p) => makeLog(p, year)),
        { '2028-02-03T08': { nova: 5 } },
        { '2028-02-03T08': { nova: 3, kampus: 3, studeo: 3 }, '2028-09-03T23': { nova: 1, kampus: 1, studeo: 1 } },
        { '2028-11-30T12': { studeo: 1300, kampus: 1290 }, '2028-09-03T23': { nova: 900 } },
        Object.fromEntries(Array.from({ length: 300 }, (_, i) => { const d = new Date(year, 0, 1 + i, 12); return [`${year}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T05`, { kampus: 1 }]; })),
        {}];
    const sizes = [[390, 844], [360, 640], [1280, 720], [1440, 900]];
    const jobs = sizes.flatMap(([width, height]) => ['fi', 'en'].map((language) => ({ width, height, language })));
    let cards = 0;
    const problems = (await Promise.all(jobs.map(async ({ width, height, language }) => {
        const page = await (await browser.createBrowserContext()).newPage();
        await page.setViewport({ width, height });
        await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
        await page.goto(`http://localhost:${PORT}/ui/wrapped/index.html`);
        await wait(400);
        const [count, found] = await page.evaluate(async (logs, year, lang) => {
            const [{ play }, { summarise }] = await Promise.all([import('/ui/wrapped/player.js'), import('/ui/wrapped/stats.js')]);
            const stage = document.getElementById('stage');
            const found = [];
            let count = 0;
            const extent = (node) => {
                if (node.matches('.poster, .player, button')) return node.getBoundingClientRect();
                // The ink: letters without their masks, digits without the strip they roll on.
                const inner = [...node.querySelectorAll('.letter, .column, .unit')];
                const range = document.createRange();
                range.selectNodeContents(node);
                const boxes = inner.length ? inner.map((n) => n.getBoundingClientRect()) : [range.getBoundingClientRect()];
                return {
                    left: Math.min(...boxes.map((q) => q.left)), right: Math.max(...boxes.map((q) => q.right)),
                    top: Math.min(...boxes.map((q) => q.top)), bottom: Math.max(...boxes.map((q) => q.bottom))
                };
            };
            for (const [n, log] of logs.entries()) {
                for (let seed = 0; seed < 6; seed++) {
                    // The seed picks the wording, so a few of them see them all.
                    const stats = { ...summarise(log, year), seed: seed * 7919 + n };
                    const player = play(stage, stats, { lang });
                    for (let i = 0; i < player.ids.length; i++) {
                        if (i) player.go(i);
                        const card = stage.querySelector('.card:last-of-type');
                        const frame = () => new Promise(requestAnimationFrame);
                        for (let k = 0; k < 2; k++) {
                            card.getAnimations({ subtree: true }).forEach((a) => a.finish());
                            await frame();
                            await frame();
                        }
                        count++;
                        const parts = [...stage.querySelectorAll('.player'), ...card.querySelectorAll('.head, .note, .big, .time, .name-big, .small, .month, .lane .name, .lane .count, .flag, .actions button, .poster')]
                            .filter((node) => { for (let e = node; e !== stage; e = e.parentNode) if (getComputedStyle(e).opacity === '0') return false; return true; })
                            .map((node) => ({ name: node.className || node.textContent, text: node.textContent.slice(0, 40), q: extent(node) }));
                        for (const [k, a] of parts.entries()) {
                            if (a.q.left < -1 || a.q.top < -1 || a.q.right > innerWidth + 1 || a.q.bottom > innerHeight + 1) found.push(`${player.ids[i]} log ${n}: "${a.text}" off the screen`);
                            for (const b of parts.slice(k + 1)) {
                                const over = Math.min(Math.min(a.q.right, b.q.right) - Math.max(a.q.left, b.q.left), Math.min(a.q.bottom, b.q.bottom) - Math.max(a.q.top, b.q.top));
                                if (over > 4) found.push(`${player.ids[i]} log ${n}: "${a.text}" over "${b.text}" by ${Math.round(over)}`);
                            }
                        }
                    }
                    player.stop();
                }
            }
            return [count, [...new Set(found)]];
        }, logs, year, language);
        cards += count;
        await page.browserContext().close();
        return found.map((f) => `${width}x${height} ${language} ${f}`);
    }))).flat();
    assert.deepEqual(problems, [], problems.join('\n'));
    console.log(`PASS  ${cards} cards fit, from phone to desktop, in Finnish and English`);
} finally {
    await browser.close();
    server.kill();
}
