// The milestone card in the popup: which one is due, that each shows once, and
// that a press or a key puts it away. Runs the real popup with dev/shim.js.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { launchBrowser, ROOT } from './harness.mjs';

const PORT = 3987;
const server = spawn(process.execPath, ['dev/serve.mjs', '--port', String(PORT)], { cwd: ROOT });
await once(server.stdout, 'data');
const browser = await launchBrowser();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function open(count, milestoneSeen, waitMs = 2400) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const state = { schoolName: 'Otaniemen lukio', adfsDomain: 'sts.edu.espoo.fi', schoolSupported: true };
    const local = { signIns: { count, last: {} }, milestoneSeen };
    await page.goto(`http://localhost:${PORT}/ui/popup.html?state=${encodeURIComponent(JSON.stringify(state))}&local=${encodeURIComponent(JSON.stringify(local))}`);
    await wait(waitMs);
    assert.deepEqual(errors, []);
    const shown = () => page.evaluate(() => document.querySelector('.milestone-number')?.textContent || null);
    const seen = () => page.evaluate(async () => (await chrome.storage.local.get({ milestoneSeen: 0 })).milestoneSeen);
    return { page, shown, seen };
}

try {
    // [sign-ins, last one seen, number on the card]
    const cases = [[99, 0, null], [100, 0, '100'], [499, 100, null], [500, 100, '500'], [1234, 500, '1\u00a0000'], [1999, 1000, null], [2000, 1000, '2\u00a0000'], ['x', 0, null]];
    await Promise.all(cases.map(async ([count, before, expected]) => {
        const { shown, seen } = await open(count, before);
        assert.equal(await shown(), expected, `${count} sign-ins, ${before} seen`);
        assert.equal(await seen(), expected ? Number(expected.replace(/\D/g, '')) : before);
    }));
    console.log('PASS  the right milestone shows, and only once');

    const early = await open(100, 0, 700);
    assert.equal(await early.seen(), 0);
    console.log('PASS  closing the popup at once does not use it up');

    const pressed = await open(100, 0);
    await pressed.page.mouse.click(160, 200);
    const keyed = await open(500, 0);
    await keyed.page.keyboard.press('Escape');
    await wait(700);
    assert.deepEqual([await pressed.shown(), await keyed.shown()], [null, null]);
    console.log('PASS  a press or a key puts it away');

    const patient = await open(100, 0, 4000);
    const tip = () => patient.page.evaluate(() => document.querySelector('.milestone-hint')?.classList.contains('is-shown'));
    assert.equal(await tip(), false);
    await wait(3000);
    assert.deepEqual([await tip(), await patient.shown()], [true, '100']);
    assert.equal(await patient.page.evaluate(() => document.querySelector('main').inert), true);
    await patient.page.keyboard.press('Enter');
    await wait(700);
    assert.deepEqual([await patient.shown(), await patient.page.evaluate(() => document.querySelector('main').inert)], [null, false]);
    console.log('PASS  it waits to be pressed, and says so after 5 seconds');

    // The line in the sign-in panel: for five sign-ins, until it is opened.
    for (const [count, seen, expected] of [[99, 0, false], [100, 0, true], [104, 0, true], [105, 0, false], [100, 100, false], [1001, 500, true]]) {
        const page = await browser.newPage();
        await page.evaluateOnNewDocument((local) => localStorage.setItem('oikotie-preview-storage', JSON.stringify({ sync: {}, local })), { signIns: { count }, milestoneSeen: seen });
        await page.goto(`http://localhost:${PORT}/dev/overlay.html`);
        await wait(500);
        assert.equal(await page.evaluate(() => Boolean(document.querySelector('#oikotie-autologin-overlay').shadowRoot.querySelector('.party'))), expected, `panel at ${count}, seen ${seen}`);
        await page.close();
    }
    console.log('PASS  the sign-in panel tells about it for five sign-ins');
} finally {
    await browser.close();
    server.kill();
}
