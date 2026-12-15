// Screenshots of every UI surface in its main states, light and dark, for
// design review. Needs the preview server (npm run preview) and a Chrome:
//   CHROME_PATH=... node dev/shots.mjs [outDir] [--only popup,setup,overlay,site]
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const base = process.env.PREVIEW_URL || 'http://localhost:3123';
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '.scratch/shots';
const onlyIdx = process.argv.indexOf('--only');
const only = onlyIdx > -1 ? process.argv[onlyIdx + 1].split(',') : null;
mkdirSync(out, { recursive: true });

const school = { schoolName: 'Otaniemen lukio', adfsDomain: 'sts.edu.espoo.fi', schoolSupported: true, novaRole: 'student', studeoLevel: 'secondary' };
const q = (state) => '?state=' + encodeURIComponent(JSON.stringify(state));

const shots = [
    ['popup', 'popup-setup', '/ui/popup.html' + q(school), 360, 600, { clip: 'body' }],
    ['popup', 'popup-empty', '/ui/popup.html' + q({}), 360, 600, { clip: 'body' }],
    ['popup', 'popup-paused', '/ui/popup.html' + q({ ...school, autoLoginEnabled: false }), 360, 600, { clip: 'body' }],
    ['popup', 'popup-unsupported', '/ui/popup.html' + q({ schoolName: 'Kauniaisten lukio', adfsDomain: '', schoolSupported: false }), 360, 600, { clip: 'body' }],
    ['popup', 'popup-en-longname', '/ui/popup.html' + q({ ...school, language: 'en', schoolName: 'Helsingin kaupungin Aleksis Kiven peruskoulu ja lukio' }), 360, 600, { clip: 'body' }],
    ['setup', 'setup-first-desktop', '/ui/setup.html' + q({}), 1280, 820, { full: true }],
    ['setup', 'setup-saved-desktop', '/ui/setup.html' + q(school), 1280, 820, { full: true }],
    ['setup', 'setup-first-phone', '/ui/setup.html' + q({}), 390, 844, { full: true }],
    ['setup', 'setup-search-desktop', '/ui/setup.html' + q({}), 1280, 820, { type: ['#schoolSearch', 'otan'] }],
    ['setup', 'setup-unsupported-desktop', '/ui/setup.html' + q({}), 1280, 820, { full: true, type: ['#schoolSearch', 'Kauniaisten lukio'], pick: true }],
    ['overlay', 'overlay-loading-0', '/dev/overlay.html?kind=loading&step=0', 800, 560],
    ['overlay', 'overlay-loading-2', '/dev/overlay.html?kind=loading&step=2', 800, 560],
    ['overlay', 'overlay-loading-phone', '/dev/overlay.html?kind=loading&step=1', 390, 700],
    ['overlay', 'overlay-slow', '/dev/overlay.html?kind=slow&step=1', 800, 560],
    ['overlay', 'overlay-slow-phone', '/dev/overlay.html?kind=slow&step=1', 390, 700],
    ['overlay', 'overlay-failed-down', '/dev/overlay.html?kind=failed&step=1&fail=noResponse', 800, 560],
    ['overlay', 'overlay-failed-changed', '/dev/overlay.html?kind=failed&step=0&fail=notFound', 800, 560],
    ['overlay', 'overlay-failed-loop-phone', '/dev/overlay.html?kind=failed&step=0&fail=loop', 390, 700],
    ['overlay', 'overlay-school', '/dev/overlay.html?kind=school', 800, 560],
    ['overlay', 'overlay-hint', '/dev/overlay.html?kind=hint', 800, 560],
    ['site', 'site-desktop', '/site/', 1280, 820, { full: true }],
    ['site', 'site-phone', '/site/', 390, 844, { full: true }],
];

const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--font-render-hinting=none'],
});
const themes = (process.env.THEMES || 'light,dark').split(',');
const looks = (process.env.LOOKS || 'a').split(',');
for (const [group, name, path, width, height, opts = {}] of shots) {
    if (only && !only.includes(group)) continue;
    for (const look of looks) for (const theme of themes) {
        const page = await browser.newPage();
        await page.setViewport({ width, height, deviceScaleFactor: 2 });
        await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]);
        await page.goto(base + path + (path.includes('?') ? '&' : '?') + `look=${look}&noswitch`, { waitUntil: 'networkidle0' });
        if (opts.type) {
            await page.click(opts.type[0]);
            await page.type(opts.type[0], opts.type[1], { delay: 20 });
            await new Promise((r) => setTimeout(r, 400));
            if (opts.pick) { await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await new Promise((r) => setTimeout(r, 300)); }
        }
        await new Promise((r) => setTimeout(r, 500));
        const file = `${out}/${name}-${looks.length > 1 ? look + '-' : ''}${theme}.png`;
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
