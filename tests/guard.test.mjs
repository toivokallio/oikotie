// Guard-rail tests: what Oikotie does when a login step goes wrong.
//
// Every hop depends on someone else's server. When one is slow, down or has
// changed, Oikotie has to say so, get out of the way and stop clicking. These
// cases fake each failure on a stand-in page with the real content scripts,
// with the panel's clocks shortened so the suite runs in seconds.
//
//   node tests/guard.test.mjs

import {
    COMMON_SCRIPTS, OVERLAY_ID, TEST_ADFS_DOMAIN,
    launchBrowser, installExtensionStubs, injectScripts, defaultSettings
} from './harness.mjs';

const TIMING = { slowMs: 400, overlayMaxMs: 2500 };

// Records clicks in Node, so the record survives any navigation.
const CLICK_RECORDER = `<script>
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a, button, input[type=submit], span[role=button]');
    if (a && window.__recordClick) window.__recordClick((a.textContent || a.value || a.id || '').replace(/\\s+/g, ' ').trim());
    if (a && a.getAttribute('data-dead') !== null) e.preventDefault();
  }, true);
</script>`;

const NOVA_ROLE_PAGE_EMPTY = `<!doctype html><html lang="fi"><body><main>Ladataan…</main>${CLICK_RECORDER}</body></html>`;
// The MPASSid button is there, but clicking it goes nowhere: MPASSid is down.
const NOVA_ROLE_PAGE_DEAD_BUTTON = `<!doctype html><html lang="fi"><body>
  <button type="button" data-dead>Käytä MPASSid:tä</button>${CLICK_RECORDER}</body></html>`;

function adfsPage({ error = '' } = {}) {
    return `<!doctype html><html lang="fi"><body>
      <form id="loginForm" onsubmit="event.preventDefault(); window.__recordClick && window.__recordClick('submitted')">
        <input id="userNameInput" name="UserName" type="email" value="aino@edu.espoo.fi">
        <input id="passwordInput" name="Password" type="password" value="salasana">
        ${error ? `<span id="errorText" style="color:#c00">${error}</span>` : ''}
        <span id="submitButton" role="button" tabindex="0" style="display:inline-block;padding:8px" onclick="document.getElementById('loginForm').requestSubmit && document.getElementById('loginForm').requestSubmit()">Kirjaudu sisään</span>
      </form>${CLICK_RECORDER}</body></html>`;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// What the panel shows right now, read through its shadow root.
async function panel(page) {
    return page.evaluate((id) => {
        const host = document.getElementById(id);
        if (!host || !host.shadowRoot) return null;
        const root = host.shadowRoot;
        const text = (sel) => { const n = root.querySelector(sel); return n ? n.textContent.trim() : null; };
        const active = root.querySelector('.step.active .label');
        return {
            title: text('.title'),
            slow: text('.slow .description'),
            active: active ? active.textContent.trim() : null,
            blocking: getComputedStyle(host).pointerEvents !== 'none',
            role: (root.querySelector('.card') || {}).getAttribute && root.querySelector('.card').getAttribute('role')
        };
    }, OVERLAY_ID);
}

async function openPage(browser, { url, body, script, settings = {}, local = {}, session = null }) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1100, height: 760 });
    const clicks = [];
    await page.exposeFunction('__recordClick', (text) => { clicks.push(text); });
    await installExtensionStubs(page, { sync: defaultSettings(settings), local });
    await page.evaluateOnNewDocument((timing, session) => {
        window.__oikotieTiming = timing;
        if (session) {
            for (const [key, value] of Object.entries(session)) sessionStorage.setItem(key, value);
        }
    }, TIMING, session);
    await page.setRequestInterception(true);
    page.on('request', (request) => {
        if (request.isInterceptResolutionHandled()) return;
        request.respond({ status: 200, contentType: 'text/html; charset=utf-8', body });
    });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await injectScripts(page, [...COMMON_SCRIPTS, script]);
    return { page, clicks };
}

const CASES = [
    {
        name: 'Slow page: the panel names the site and offers to step aside',
        async run(browser) {
            const { page } = await openPage(browser, {
                url: 'https://nova.otava.fi/login/student', body: NOVA_ROLE_PAGE_EMPTY, script: 'scripts/nova-content.js'
            });
            await wait(900);
            const p = await panel(page);
            await page.close();
            if (!p) return 'no panel';
            if (!/Nova on nyt hidas/.test(p.slow || '')) return `slow note was "${p.slow}"`;
            return null;
        }
    },
    {
        name: 'Page changed: the panel turns into a message, stops blocking, and a late button is left alone',
        async run(browser) {
            const { page, clicks } = await openPage(browser, {
                url: 'https://nova.otava.fi/login/student', body: NOVA_ROLE_PAGE_EMPTY, script: 'scripts/nova-content.js'
            });
            await wait(3000);
            const p = await panel(page);
            await page.evaluate(() => {
                const b = document.createElement('button');
                b.textContent = 'Käytä MPASSid:tä';
                b.setAttribute('data-dead', '');
                document.body.appendChild(b);
            });
            await wait(1500);
            await page.close();
            if (!p) return 'panel vanished without a word';
            if (!/Oikotie eksyi/.test(p.title || '')) return `title was "${p.title}"`;
            if (p.blocking) return 'failed panel still blocks the page';
            if (p.role !== 'alert') return `role was ${p.role}`;
            if (clicks.length) return `clicked after giving up: ${clicks.join(', ')}`;
            return null;
        }
    },
    {
        name: 'MPASSid down: after the click the panel waits on MPASSid and says it is not responding',
        async run(browser) {
            const { page, clicks } = await openPage(browser, {
                url: 'https://nova.otava.fi/login/student', body: NOVA_ROLE_PAGE_DEAD_BUTTON, script: 'scripts/nova-content.js'
            });
            await wait(900);
            const during = await panel(page);
            await wait(2300);
            const after = await panel(page);
            const clicksAtFailure = clicks.length;
            await wait(1500);
            await page.close();
            // The page never starts to leave, so the click is made again until
            // Oikotie gives up, and never after that.
            if (!clicksAtFailure) return 'the button was never clicked';
            if (clicks.length !== clicksAtFailure) return 'still clicking after giving up';
            if (!during || during.active !== 'MPASSid') return `active step during the wait was ${during && during.active}`;
            if (!/MPASSid on nyt hidas/.test(during.slow || '')) return `slow note was "${during.slow}"`;
            if (!after || !/MPASSid ei vastaa/.test(after.title || '')) return `title after was "${after && after.title}"`;
            return null;
        }
    },
    {
        name: '"Kirjaudun itse" stops Oikotie on this tab, across a reload too',
        async run(browser) {
            const { page, clicks } = await openPage(browser, {
                url: 'https://nova.otava.fi/login/student', body: NOVA_ROLE_PAGE_EMPTY, script: 'scripts/nova-content.js'
            });
            await wait(700);
            await page.evaluate((id) => document.getElementById(id).shadowRoot.querySelector('.slow .text-button').click(), OVERLAY_ID);
            await wait(400);
            const gone = !(await panel(page));
            await page.evaluate(() => {
                const b = document.createElement('button');
                b.textContent = 'Käytä MPASSid:tä';
                b.setAttribute('data-dead', '');
                document.body.appendChild(b);
            });
            await wait(1200);
            const clicksBeforeReload = clicks.length;
            await page.reload({ waitUntil: 'domcontentloaded' });
            await injectScripts(page, [...COMMON_SCRIPTS, 'scripts/nova-content.js']);
            await wait(1200);
            const afterReload = await panel(page);
            await page.close();
            if (!gone) return 'panel stayed up after "Kirjaudun itse"';
            if (clicksBeforeReload) return 'clicked after the user took over';
            if (afterReload) return 'panel came back after a reload';
            return null;
        }
    },
    {
        name: 'Loop: a tab that keeps returning to the same page stops clicking and says why',
        async run(browser) {
            const now = Date.now();
            const { page, clicks } = await openPage(browser, {
                url: 'https://nova.otava.fi/login/student', body: NOVA_ROLE_PAGE_DEAD_BUTTON, script: 'scripts/nova-content.js',
                session: { 'oikotie-clicks': JSON.stringify([1, 2, 3, 4, 5, 6].map((i) => now - i * 10000)) }
            });
            await wait(800);
            const p = await panel(page);
            await page.close();
            if (clicks.length) return `clicked ${clicks.length} time(s) inside a loop`;
            if (!p || !/kiertää kehää/.test(p.title || '')) return `title was "${p && p.title}"`;
            return null;
        }
    },
    {
        name: 'School login shows an error: Sign in is never pressed again',
        async run(browser) {
            const { page, clicks } = await openPage(browser, {
                url: `https://${TEST_ADFS_DOMAIN}/adfs/ls/?client-request-id=x`, body: adfsPage({ error: 'Väärä käyttäjätunnus tai salasana.' }),
                script: 'scripts/adfs-content.js',
                local: { loginFlow: { service: 'kampus', startedAt: Date.now() } }
            });
            await wait(3500);
            await page.close();
            if (clicks.length) return `pressed Sign in despite the error: ${clicks.join(', ')}`;
            return null;
        }
    },
    {
        name: 'School login: at most two automatic tries per tab',
        async run(browser) {
            const now = Date.now();
            const { page, clicks } = await openPage(browser, {
                url: `https://${TEST_ADFS_DOMAIN}/adfs/ls/?client-request-id=x`, body: adfsPage(),
                script: 'scripts/adfs-content.js',
                local: { loginFlow: { service: 'kampus', startedAt: Date.now() } },
                session: { 'oikotie-clicks': JSON.stringify([now - 20000, now - 60000]) }
            });
            await wait(3500);
            await page.close();
            if (clicks.length) return `pressed Sign in a third time: ${clicks.join(', ')}`;
            return null;
        }
    },
    {
        name: 'School login, first try: Sign in is pressed (the guard does not block the normal case)',
        async run(browser) {
            const { page, clicks } = await openPage(browser, {
                url: `https://${TEST_ADFS_DOMAIN}/adfs/ls/?client-request-id=x`, body: adfsPage(),
                script: 'scripts/adfs-content.js',
                local: { loginFlow: { service: 'kampus', startedAt: Date.now() } }
            });
            await wait(3500);
            await page.close();
            if (!clicks.length) return 'Sign in was never pressed';
            return null;
        }
    }
];

// The bar shows the furthest step reached, whatever page the route is on now.
const barCase = ({ name, url, body = NOVA_ROLE_PAGE_EMPTY, script, saved, expect, slowName }) => ({
    name,
    async run(browser) {
        const now = Date.now();
        const { page } = await openPage(browser, {
            url, body, script,
            local: {
                loginFlow: { service: 'nova', startedAt: now },
                loginProgress_nova: { step: 2, stepAt: now - saved, touchedAt: now - saved }
            }
        });
        await wait(900);
        const p = await panel(page);
        await page.close();
        if (!p) return 'no panel';
        if (p.active !== expect) return `active step was ${p.active}`;
        if (!(p.slow || '').startsWith(slowName)) return `slow note was "${p.slow}"`;
        return null;
    }
});

CASES.push(
    barCase({
        name: 'Back through MPASSid after the school: the bar stays on the school, the slow note names MPASSid',
        url: 'https://mpass-proxy.csc.fi/idp/profile/oidc/authorize?execution=e1s2', script: 'scripts/mpass-content.js',
        saved: 60000, expect: 'Koulu', slowName: 'MPASSid'
    }),
    barCase({
        name: 'Back on the service right after: the bar still stays on the school',
        url: 'https://nova.otava.fi/login/student', script: 'scripts/nova-content.js',
        saved: 5000, expect: 'Koulu', slowName: 'Nova'
    }),
    barCase({
        name: 'A new login later on starts the bar over',
        url: 'https://nova.otava.fi/login/student', script: 'scripts/nova-content.js',
        saved: 60000, expect: 'Nova', slowName: 'Nova'
    }),
    {
        name: 'Changing views inside Nova: the bar waits on Nova, moves to MPASSid once, and never back',
        async run(browser) {
            // The role link opens the role page in place, like the real Nova.
            const body = `<!doctype html><html lang="fi"><body><a href="login/student" id="role">Opiskelija</a><script>
                document.getElementById('role').addEventListener('click', function (e) {
                    e.preventDefault();
                    history.pushState({}, '', '/login/student');
                    setTimeout(function () { document.body.innerHTML = '<button type="button">Käytä MPASSid:tä</button>'; }, 900);
                });
            </script></body></html>`;
            const { page } = await openPage(browser, { url: 'https://nova.otava.fi/', body, script: 'scripts/nova-content.js' });
            const seen = [];
            for (let i = 0; i < 40; i++) {
                const p = await panel(page);
                if (p && p.active && seen[seen.length - 1] !== p.active) seen.push(p.active);
                await wait(50);
            }
            await page.close();
            return seen.join(' > ') === 'Nova > MPASSid' ? null : `bar went ${seen.join(' > ')}`;
        }
    }
);

CASES.push({
    name: 'Typing the password by hand: Sign in is left to the user, and the hint goes away',
    async run(browser) {
        const { page, clicks } = await openPage(browser, {
            url: `https://${TEST_ADFS_DOMAIN}/adfs/ls/?client-request-id=x`, body: adfsPage().replace('value="salasana"', ''),
            script: 'scripts/adfs-content.js',
            local: { loginFlow: { service: 'kampus', startedAt: Date.now() } }
        });
        const hint = () => page.evaluate(() => Boolean(document.getElementById('oikotie-autologin-hint')));
        await wait(500);
        const before = await hint();
        await page.type('#passwordInput', 'sala', { delay: 150 });
        await wait(1500);
        const after = await hint();
        await page.close();
        if (!before) return 'the hint never showed';
        if (clicks.some((c) => /Kirjaudu|submitted/.test(c))) return `sent a half-typed password: ${clicks.join(', ')}`;
        if (after) return 'the hint stayed up while typing';
        return null;
    }
});

const browser = await launchBrowser();
let failures = 0;
for (const testCase of CASES) {
    let problem;
    try {
        problem = await testCase.run(browser);
    } catch (error) {
        problem = `threw: ${error.message}`;
    }
    if (problem) {
        failures++;
        console.log(`FAIL  ${testCase.name}\n        ${problem}`);
    } else {
        console.log(`pass  ${testCase.name}`);
    }
}
await browser.close();
console.log(`\n${failures === 0 ? 'ALL GUARD CASES PASSED' : `${failures} guard case(s) failed`}`);
process.exit(failures === 0 ? 0 : 1);
