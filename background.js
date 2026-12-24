// Background service worker – open setup on install and keep the dynamic
// ADFS content script registration in sync with the user's settings.
//
// Every supported service (Kampus, Nova, Studeo) ends on the same school ADFS
// page, so one registration covers all of them.
//
// The ADFS domain is chosen per school at setup time, so it can't be a
// static content script in the manifest. It used to be injected from a
// tabs.onUpdated listener via scripting.executeScript, but that only fires
// while this background script happens to be running - Firefox-family
// browsers suspend it when idle, so that approach silently missed
// navigations once the extension went to sleep. registerContentScripts
// instead hands the pattern to the browser's own content-script engine,
// which injects it regardless of whether this script is currently awake.

const extensionApi = globalThis.browser || globalThis.chrome;

const ADFS_SCRIPT_ID = 'adfs-auto-login';

function getAdfsPattern(domain) {
    return `https://${domain}/adfs/ls/*`;
}

async function openSetupPage() {
    if (!extensionApi.runtime?.openOptionsPage) {
        throw new Error('Options page API is not available');
    }

    await extensionApi.runtime.openOptionsPage();
    return { opened: true, tabId: null, method: 'options' };
}

function sendAsyncResponse(sendResponse, action) {
    action()
        .then((result) => sendResponse(result))
        .catch((error) => {
            console.error('Oikotie:', error);
            sendResponse({
                opened: false,
                closed: 0,
                error: error?.message || String(error)
            });
        });
}

async function getRegisteredAdfsScript() {
    const scripts = await extensionApi.scripting.getRegisteredContentScripts({ ids: [ADFS_SCRIPT_ID] });
    return scripts[0] || null;
}

// Saving the settings reports itself several ways at once (the message, the
// storage change, the new permission). One run at a time: two together would
// both find no script and both register it, and the second one fails.
let lastSync = Promise.resolve();

function syncAdfsContentScript() {
    const run = lastSync.then(applyAdfsContentScript);
    lastSync = run.catch(() => {});
    return run;
}

async function applyAdfsContentScript() {
    if (!extensionApi.scripting?.registerContentScripts) {
        return;
    }

    const settings = await extensionApi.storage.sync.get({
        adfsDomain: '',
        autoLoginEnabled: true,
        schoolSupported: true
    });

    const configuredDomain = (settings.adfsDomain || '').trim().toLowerCase();
    const wantsRegistration = Boolean(
        settings.autoLoginEnabled && settings.schoolSupported && configuredDomain
    );

    const pattern = wantsRegistration ? getAdfsPattern(configuredDomain) : null;
    const hasPermission = pattern && extensionApi.permissions?.contains
        ? await extensionApi.permissions.contains({ origins: [pattern] })
        : false;

    const existing = await getRegisteredAdfsScript();

    if (!wantsRegistration || !hasPermission) {
        if (existing) {
            await extensionApi.scripting.unregisterContentScripts({ ids: [ADFS_SCRIPT_ID] });
        }
        return;
    }

    if (existing && existing.matches?.length === 1 && existing.matches[0] === pattern) {
        return;
    }

    if (existing) {
        await extensionApi.scripting.unregisterContentScripts({ ids: [ADFS_SCRIPT_ID] });
    }

    await extensionApi.scripting.registerContentScripts([{
        id: ADFS_SCRIPT_ID,
        matches: [pattern],
        js: ['scripts/services.js', 'ui/i18n.js', 'scripts/content-common.js', 'scripts/adfs-content.js'],
        runAt: 'document_end'
    }]);
}

// The same as reachedMilestone in scripts/services.js.
function reachedMilestone(count) {
    if (count >= 1000) return Math.floor(count / 1000) * 1000;
    return count >= 500 ? 500 : count >= 100 ? 100 : 0;
}

// The year whose Wrapped is out now, or 0. It is out all December, by the
// device's own clock, when January to November hold enough sign-ins to
// tell something. The same as in
// scripts/services.js.
const WRAPPED_MIN_SIGN_INS = 5;

function wrappedYear(log, now = new Date()) {
    if (now.getMonth() !== 11) return 0;
    const year = now.getFullYear();
    const counted = new RegExp(`^${year}-(0[1-9]|1[01])-\\d\\dT\\d\\d$`);
    let total = 0;
    for (const [hour, counts] of Object.entries(log || {})) {
        if (!counted.test(hour)) continue;
        for (const id of ['kampus', 'nova', 'studeo']) {
            if (Number.isSafeInteger(counts?.[id]) && counts[id] > 0) total += counts[id];
        }
    }
    return total >= WRAPPED_MIN_SIGN_INS ? year : 0;
}

// Without access to the login sites nothing can show on the pages themselves,
// so the toolbar icon carries a mark; the popup says what to do. Otherwise it
// shows "1" for a Wrapped not opened yet, or a milestone waiting: 100, 500, 1k.
async function updateBadge() {
    const origins = [...(extensionApi.runtime.getManifest().host_permissions || [])];
    const { adfsDomain } = await extensionApi.storage.sync.get({ adfsDomain: '' });
    if (adfsDomain) origins.push(getAdfsPattern(adfsDomain));
    const allowed = await extensionApi.permissions.contains({ origins });
    const { signIns, milestoneSeen, wrappedSeen } = await extensionApi.storage.local.get({ signIns: null, milestoneSeen: 0, wrappedSeen: 0 });
    const wrapped = wrappedYear(signIns?.log);
    const milestone = reachedMilestone(Number(signIns?.count) || 0);
    const due = milestone > (Number(milestoneSeen) || 0);
    await extensionApi.action.setBadgeBackgroundColor({ color: allowed ? '#ff5436' : '#a12020' });
    await extensionApi.action.setBadgeTextColor?.({ color: allowed ? '#1c1311' : '#ffffff' });
    await extensionApi.action.setBadgeText({
        text: !allowed ? '!' : wrapped && wrapped !== wrappedSeen ? '1' : !due ? '' : milestone < 1000 ? String(milestone) : `${milestone / 1000}k`
    });
}

function onAccessChange() {
    runSync('permissions');
    refreshBadge();
}

// One at a time, so an older answer never replaces a newer one.
let lastBadge = Promise.resolve();
let badgeDay = '';

function refreshBadge() {
    badgeDay = new Date().toDateString();
    lastBadge = lastBadge.then(updateBadge).catch((error) => console.error('Oikotie: could not update the badge', error));
}

// Wrapped comes and goes by the date, in a browser that may stay open for
// weeks. Every start of this script checks it: the browser starting, a
// sign-in, a message. Around December so does switching tabs, which needs no
// permission and says nothing about the page. A listener has to be added while
// the script starts for the browser to wake it up again.
refreshBadge();

function nearWrapped(now = new Date()) {
    const [month, day] = [now.getMonth(), now.getDate()];
    return month === 11 || (month === 10 && day >= 20) || (month === 0 && day <= 2);
}

if (nearWrapped()) {
    extensionApi.tabs?.onActivated?.addListener(() => {
        if (new Date().toDateString() !== badgeDay) refreshBadge();
    });
}

extensionApi.permissions.onAdded.addListener(onAccessChange);
extensionApi.permissions.onRemoved.addListener(onAccessChange);

function runSync(context) {
    syncAdfsContentScript().catch((error) => {
        console.error(`Oikotie: Failed to sync ADFS content script (${context})`, error);
    });
}

extensionApi.runtime.onInstalled.addListener((details) => {
    onAccessChange();

    if (details.reason === 'install') {
        openSetupPage().catch((error) => {
            console.error('Oikotie: Failed to open setup page on install', error);
        });
    }
});

if (extensionApi.runtime.onStartup) {
    extensionApi.runtime.onStartup.addListener(onAccessChange);
}

if (extensionApi.storage?.onChanged) {
    extensionApi.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === 'local' && ('signIns' in changes || 'milestoneSeen' in changes || 'wrappedSeen' in changes)) refreshBadge();
        if (areaName !== 'sync') return;
        if (!('adfsDomain' in changes) && !('autoLoginEnabled' in changes) && !('schoolSupported' in changes)) {
            return;
        }
        runSync('storage.onChanged');
    });
}

// How many sign-ins Oikotie has handled, for the popup. Kept on this device
// only. The same service again within two minutes is another try at the same
// sign-in, not a new one.
//
// The log holds the same sign-ins by local hour ('2027-01-12T08': { nova: 1 }),
// for the yearly Wrapped, which is drawn on the device too. A little over a
// year is kept.
const SIGN_IN_RETRY_MS = 2 * 60 * 1000;
const LOG_KEEP_MS = 400 * 24 * 60 * 60 * 1000;

function hourKey(time) {
    const d = new Date(time);
    const two = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}`;
}

let lastCount = Promise.resolve();

function countSignIn(serviceId) {
    lastCount = lastCount.then(async () => {
        const { signIns: stored } = await extensionApi.storage.local.get({ signIns: null });
        const signIns = { count: stored?.count || 0, last: stored?.last || {}, log: stored?.log || {} };
        const now = Date.now();
        // A last sign-in in the future means the clock has been set back since.
        const since = now - (signIns.last[serviceId] || 0);
        const isRetry = since >= 0 && since < SIGN_IN_RETRY_MS;
        const oldest = hourKey(now - LOG_KEEP_MS);
        const log = Object.fromEntries(Object.entries(signIns.log).filter(([hour]) => hour >= oldest));
        if (!isRetry) {
            const hour = hourKey(now);
            log[hour] = { ...log[hour], [serviceId]: (log[hour]?.[serviceId] || 0) + 1 };
        }
        await extensionApi.storage.local.set({
            signIns: {
                count: signIns.count + (isRetry ? 0 : 1),
                last: { ...signIns.last, [serviceId]: now },
                log
            }
        });
        return { counted: !isRetry };
    }).catch((error) => {
        console.error('Oikotie: could not count the sign-in', error);
        return { counted: false };
    });
    return lastCount;
}

extensionApi.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'openSetupPage') {
        sendAsyncResponse(sendResponse, openSetupPage);
        return true;
    }

    // The in-page overlays want the brand typeface, but a content script on a
    // third-party page cannot load extension files without listing them as
    // web-accessible, which would let any site detect Oikotie. Handing the
    // bytes over the message channel keeps the font private.
    if (request.action === 'getOverlayFont') {
        sendAsyncResponse(sendResponse, async () => {
            const response = await fetch(extensionApi.runtime.getURL('ui/fonts/schibsted-grotesk.woff2'));
            const bytes = new Uint8Array(await response.arrayBuffer());
            let binary = '';
            for (let i = 0; i < bytes.length; i += 0x8000) {
                binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
            }
            return { font: btoa(binary) };
        });
        return true;
    }

    if (request.action === 'countSignIn') {
        sendAsyncResponse(sendResponse, () => countSignIn(String(request.serviceId)));
        return true;
    }

    if (request.action === 'syncAdfsAutomation') {
        sendAsyncResponse(sendResponse, async () => {
            await syncAdfsContentScript();
            return { opened: true };
        });
        return true;
    }
});
