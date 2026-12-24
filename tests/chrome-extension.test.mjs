// The built extension in a real Chrome: the popup's size, a clean error list,
// and what happens when Chrome keeps Oikotie off the login sites.
//
// The other browser tests inject the scripts into a page, so they never see
// the popup window, the background script or site access. Branded Chrome won't
// load an unpacked extension from a script; Chrome for Testing will:
//
//   npx @puppeteer/browsers install chrome@stable
//   npm run build && CHROME_TESTING_PATH=/path/to/chrome npm run test:chrome

import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { ROOT } from './harness.mjs';

const SCHOOL = { schoolName: 'Otaniemen lukio', adfsDomain: 'sts.edu.espoo.fi', schoolSupported: true };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let failed = false;
function check(name, ok, detail) {
    failed ||= !ok;
    console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(detail));
}

const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_TESTING_PATH,
    headless: true, pipe: true, enableExtensions: true, args: ['--no-sandbox']
});
try {
    const id = await browser.installExtension(path.join(ROOT, 'dist/chrome'));
    await wait(1500);
    const worker = async () => (await browser.waitForTarget((t) => t.type() === 'service_worker' && t.url().includes(id))).worker();
    const inWorker = async (fn, arg) => (await worker()).evaluate(fn, arg);
    const badge = () => inWorker(() => chrome.action.getBadgeText({}));

    const manage = await browser.newPage();
    await manage.goto('chrome://extensions');
    const errors = () => manage.evaluate(async (id) => (await chrome.developerPrivate.getExtensionInfo(id)).runtimeErrors.map((e) => e.message), id);
    const siteAccess = async (hostAccess) => {
        await manage.evaluate((id, hostAccess) => chrome.developerPrivate.updateExtensionConfiguration({ extensionId: id, hostAccess }), id, hostAccess);
        await wait(1000);
    };

    async function openPopup() {
        await manage.bringToFront();
        await inWorker(() => chrome.action.openPopup());
        const target = await browser.waitForTarget((t) => t.url().endsWith('/ui/popup.html'), { timeout: 8000 });
        const page = await target.asPage();
        await wait(1000);
        const seen = await page.evaluate(() => ({
            width: innerWidth,
            asks: document.getElementById('accessState').offsetHeight > 0,
            ready: document.getElementById('readyState').offsetHeight > 0
        }));
        return { page, seen };
    }

    check('a fresh install may run on every login site', (await inWorker(() => chrome.permissions.contains({ origins: chrome.runtime.getManifest().host_permissions }))));
    check('no mark on the toolbar icon', await badge() === '', await badge());

    // The school's own page is asked for on Save; Chrome's question can't be
    // answered from a script, so a school without one stands in for it here.
    await inWorker((s) => chrome.storage.sync.set(s), { ...SCHOOL, adfsDomain: '', schoolSupported: false });
    let popup = await openPopup();
    check('the popup is 320 pixels wide', popup.seen.width === 320, popup.seen);
    check('the popup shows the switches', popup.seen.ready && !popup.seen.asks, popup.seen);
    await popup.page.close().catch(() => {});

    await siteAccess('ON_CLICK');
    check('Chrome holds the sites back: the toolbar icon is marked', await badge() === '!', await badge());
    popup = await openPopup();
    check('and the popup asks for permission', popup.seen.asks && !popup.seen.ready, popup.seen);
    check('still 320 pixels wide', popup.seen.width === 320, popup.seen);
    await popup.page.close().catch(() => {});

    await siteAccess('ON_ALL_SITES');
    check('access given back: the mark goes away', await badge() === '', await badge());

    for (const [count, milestoneSeen, text] of [[99, 0, ''], [100, 0, '100'], [100, 100, ''], [1200, 500, '1k'], [2000, 1000, '2k']]) {
        await inWorker((v) => chrome.storage.local.set(v), { signIns: { count, last: {}, log: {} }, milestoneSeen });
        await wait(300);
        check(`icon at ${count} sign-ins, ${milestoneSeen} seen: "${text}"`, await badge() === text, await badge());
    }
    await inWorker(() => chrome.storage.local.remove(['signIns', 'milestoneSeen']));

    // A school whose own page Oikotie has not been let onto yet.
    await inWorker((s) => chrome.storage.sync.set(s), SCHOOL);
    popup = await openPopup();
    check('the school\'s page not allowed: the popup asks', popup.seen.asks, popup.seen);
    await popup.page.close().catch(() => {});

    // Save reports itself several ways at the same moment.
    const syncs = await inWorker(async () => {
        chrome.permissions.contains = async () => true;
        return Promise.allSettled([1, 2, 3, 4].map(() => syncAdfsContentScript()));
    });
    const scripts = await inWorker(() => chrome.scripting.getRegisteredContentScripts());
    check('saving sets up the school\'s page once, without tripping over itself',
        scripts.length === 1 && syncs.every((s) => s.status === 'fulfilled'), { scripts, syncs });
    check('nothing in Chrome\'s error list', (await errors()).length === 0, await errors());

    // Last, since the question stays open: nothing can answer it from here.
    await siteAccess('ON_CLICK');
    // In a tab: the popup window itself closes when Chrome's question opens.
    const tab = await browser.newPage();
    await tab.goto(`chrome-extension://${id}/ui/popup.html`);
    await wait(1000);
    await tab.evaluate(() => {
        const request = chrome.permissions.request.bind(chrome.permissions);
        chrome.permissions.request = (what) => {
            window.asked = { origins: what.origins.length, outcome: 'waiting for an answer' };
            return request(what).then(
                (granted) => { window.asked.outcome = granted; return granted; },
                (error) => { window.asked.outcome = String(error); throw error; }
            );
        };
    });
    await tab.click('#allowAccess');
    await wait(1000);
    // `true` when Chrome gives a site it once had back without asking again.
    const asked = await tab.evaluate(() => window.asked);
    check('its button asks Chrome for every site', asked?.origins === 9 && ['waiting for an answer', true].includes(asked.outcome), asked);
    await tab.close().catch(() => {});
} finally {
    await browser.close();
}
process.exit(failed ? 1 : 0);
