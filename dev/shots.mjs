// Screenshots of every UI surface in its main states, light and dark, for
// design review. Needs the preview server (npm run preview) and a Chrome:
//   CHROME_PATH=... node dev/shots.mjs [outDir] [--only popup,setup,overlay,site]
// The gallery (dev/gallery.html) shows the ones in dev/shots:
//   node dev/shots.mjs dev/shots
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const base = process.env.PREVIEW_URL || 'http://localhost:3123';
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '.scratch/shots';
const onlyIdx = process.argv.indexOf('--only');
const only = onlyIdx > -1 ? process.argv[onlyIdx + 1].split(',') : null;
mkdirSync(out, { recursive: true });

const school = { schoolName: 'Otaniemen lukio', adfsDomain: 'sts.edu.espoo.fi', schoolSupported: true, novaRole: 'student', studeoLevel: 'secondary' };
const q = (state) => '?state=' + encodeURIComponent(JSON.stringify(state));

const tally = (count) => '&local=' + encodeURIComponent(JSON.stringify({ signIns: { count, last: {} } }));

const shots = [
    ['popup', 'popup-setup', 'Popup, ready', '/ui/popup.html' + q(school), 360, 600, { clip: 'body' }],
    ['popup', 'popup-tally', 'Popup, time saved', '/ui/popup.html' + q(school) + tally(216), 360, 640, { clip: 'body' }],
    ['popup', 'popup-tally-first', 'Popup, first sign-in handled', '/ui/popup.html' + q(school) + tally(1), 360, 640, { clip: 'body' }],
    ['popup', 'popup-tally-most-en', 'Popup, thousands of sign-ins, English', '/ui/popup.html' + q({ ...school, language: 'en' }) + tally(12345), 360, 640, { clip: 'body' }],
    ['popup', 'popup-empty', 'Popup, first run', '/ui/popup.html' + q({}), 360, 600, { clip: 'body' }],
    ['popup', 'popup-paused', 'Popup, paused', '/ui/popup.html' + q({ ...school, autoLoginEnabled: false }), 360, 600, { clip: 'body' }],
    ['popup', 'popup-unsupported', 'Popup, unsupported school', '/ui/popup.html' + q({ schoolName: 'Kauniaisten lukio', adfsDomain: '', schoolSupported: false }), 360, 600, { clip: 'body' }],
    ['popup', 'popup-en-longname', 'Popup, English and a long school name', '/ui/popup.html' + q({ ...school, language: 'en', schoolName: 'Helsingin kaupungin Aleksis Kiven peruskoulu ja lukio' }), 360, 600, { clip: 'body' }],
    ['popup', 'popup-no-access', 'Popup, the browser blocks the login sites', '/ui/popup.html' + q({ ...school, noAccess: true }), 360, 600, { clip: 'body' }],
    ['popup', 'popup-info', 'Popup, explanation open', '/ui/popup.html' + q(school), 360, 600, { clip: 'body', hover: '#autofillInfo button' }],
    ['popup', 'popup-info-en', 'Popup, explanation open, English', '/ui/popup.html' + q({ ...school, language: 'en' }), 360, 600, { clip: 'body', hover: '#autofillInfo button' }],
    ['setup', 'setup-first-desktop', 'Settings, first run', '/ui/setup.html' + q({}), 1280, 820, { full: true }],
    ['setup', 'setup-saved-desktop', 'Settings, saved', '/ui/setup.html' + q(school), 1280, 820, { full: true }],
    ['setup', 'setup-first-phone', 'Settings, narrow window', '/ui/setup.html' + q({}), 390, 844, { full: true }],
    ['setup', 'setup-search-desktop', 'Settings, searching for a school', '/ui/setup.html' + q({}), 1280, 820, { type: ['#schoolSearch', 'otan'] }],
    ['setup', 'setup-supported-desktop', 'Settings, supported school picked', '/ui/setup.html' + q({}), 1280, 820, { full: true, type: ['#schoolSearch', 'Otaniemen lukio'], pick: true }],
    ['setup', 'setup-just-saved-desktop', 'Settings, just saved', '/ui/setup.html' + q(school), 1280, 820, { full: true, click: '#saveBtn' }],
    ['setup', 'setup-just-saved-phone', 'Settings, just saved, narrow window', '/ui/setup.html' + q(school), 390, 844, { full: true, click: '#saveBtn' }],
    ['setup', 'setup-unsupported-desktop', 'Settings, unsupported school', '/ui/setup.html' + q({}), 1280, 820, { full: true, type: ['#schoolSearch', 'Kauniaisten lukio'], pick: true }],
    ['overlay', 'overlay-loading-0', 'Signing in, step 1', '/dev/overlay.html?kind=loading&step=0', 800, 560],
    ['overlay', 'overlay-loading-2', 'Signing in, school login', '/dev/overlay.html?kind=loading&step=2', 800, 560],
    ['overlay', 'overlay-loading-phone', 'Signing in, narrow window', '/dev/overlay.html?kind=loading&step=1', 390, 700],
    ['overlay', 'overlay-slow', 'A site is slow', '/dev/overlay.html?kind=slow&step=1', 800, 560],
    ['overlay', 'overlay-slow-phone', 'A site is slow, narrow window', '/dev/overlay.html?kind=slow&step=1', 390, 700],
    ['overlay', 'overlay-failed-down', 'A site is down', '/dev/overlay.html?kind=failed&step=1&fail=noResponse', 800, 560],
    ['overlay', 'overlay-failed-changed', 'The page has changed', '/dev/overlay.html?kind=failed&step=0&fail=notFound', 800, 560],
    ['overlay', 'overlay-failed-loop-phone', 'The login loops, narrow window', '/dev/overlay.html?kind=failed&step=0&fail=loop', 390, 700],
    ['overlay', 'overlay-school', 'No school chosen', '/dev/overlay.html?kind=school', 800, 560],
    ['overlay', 'overlay-hint', 'Click to continue', '/dev/overlay.html?kind=hint', 800, 560],
    ['overlay', 'overlay-hint-phone', 'Click to continue, narrow window', '/dev/overlay.html?kind=hint', 390, 700],
    ['site', 'site-desktop', 'Website', '/site/', 1280, 820, { full: true }],
    ['site', 'site-phone', 'Website, phone', '/site/', 390, 844, { full: true }],
];

writeFileSync(`${out}/index.json`, JSON.stringify(shots.map(([group, name, label, path, width]) => ({ group, name, label, path, width }))));

const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--font-render-hinting=none'],
});
const themes = (process.env.THEMES || 'light,dark').split(',');

for (const [group, name, , path, width, height, opts = {}] of shots) {
    if (only && !only.includes(group)) continue;
    for (const theme of themes) {
        const page = await browser.newPage();
        await page.setViewport({ width, height, deviceScaleFactor: 2 });
        await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]);
        await page.goto(base + path, { waitUntil: 'networkidle0' });
        if (opts.type) {
            await page.click(opts.type[0]);
            await page.type(opts.type[0], opts.type[1], { delay: 20 });
            await new Promise((r) => setTimeout(r, 400));
            if (opts.pick) { await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await new Promise((r) => setTimeout(r, 300)); }
        }
        if (opts.click) await page.click(opts.click);
        if (opts.hover) await page.hover(opts.hover);
        await new Promise((r) => setTimeout(r, 500));
        const file = `${out}/${name}-${theme}.png`;
        if (opts.clip) {
            const el = await page.$(opts.clip);
            await el.screenshot({ path: file });
        } else {
            await page.screenshot({ path: file, fullPage: Boolean(opts.full) });
        }
        await page.close();
    }
}
await browser.close();
console.log('wrote', out);
