// Shared content-script helpers for Oikotie.
//
// Everything here is service-agnostic. The DOM-poking half (finding a control,
// clicking it like a user would, waiting for a single-page app to render it)
// started life inside the Kampus login script and was hardened against a
// handful of real failures - slow-loading SPAs, our own overlay swallowing
// synthetic clicks, pages that cancel the click and navigate themselves. Nova
// and Studeo hit the same problems, so it lives here now.

(function () {
    'use strict';

    const services = globalThis.OikotieServices || {};
    const includesServiceHost = services.includesServiceHost || (() => false);
    const getServiceIdFromValue = services.getServiceIdFromValue || (() => null);

    const OVERLAY_ID_PREFIX = 'oikotie-autologin';
    const LOADING_OVERLAY_ID = `${OVERLAY_ID_PREFIX}-overlay`;
    const SCHOOL_REQUIRED_OVERLAY_ID = `${OVERLAY_ID_PREFIX}-school-required`;
    const HINT_OVERLAY_ID = `${OVERLAY_ID_PREFIX}-hint`;

    const FLOW_MAX_AGE_MS = 10 * 60 * 1000;

    // ---------------------------------------------------------------------
    // Overlay design tokens
    //
    // The overlays live inside shadow roots on pages we do not control, so they
    // cannot inherit anything and every value has to be restated. These mirror
    // ui/brand.css (rules in docs/DESIGN.md); change both together.
    //
    // "Oikotie Grotesk" is the brand face, registered on the page by
    // loadOverlayFont(). Until it arrives - or if it never does - the system
    // stack takes over.
    // ---------------------------------------------------------------------

    const OVERLAY_FONT_FAMILY = 'Oikotie Grotesk';

    const OVERLAY_TOKENS = [
        `--o-font: "${OVERLAY_FONT_FAMILY}", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;`,
        '--o-panel: #ffffff;',
        '--o-text: #141a18;',
        '--o-muted: #5a625f;',
        '--o-line: #dfe2e0;',
        '--o-track: #eceeed;',
        '--o-fill: #0f5a48;',
        '--o-hover: rgba(20, 26, 24, 0.05);',
        '--o-action: #141a18;',
        '--o-action-hover: #2b3330;',
        '--o-action-text: #ffffff;',
        '--o-focus: #0f5a48;',
        '--o-veil: rgba(255, 255, 255, 0.7);',
        '--o-shadow: 0 1px 2px rgba(20, 26, 24, 0.08), 0 12px 32px rgba(20, 26, 24, 0.14);',
        '--o-ease: cubic-bezier(0.2, 0, 0, 1);'
    ].join(' ');

    const OVERLAY_DARK_TOKENS = [
        '--o-panel: #202423;',
        '--o-text: #eceeed;',
        '--o-muted: #9aa29f;',
        '--o-line: #2c3130;',
        '--o-track: #2c3130;',
        '--o-fill: #4fb894;',
        '--o-hover: rgba(236, 238, 237, 0.06);',
        '--o-action: #eceeed;',
        '--o-action-hover: #ffffff;',
        '--o-action-text: #121413;',
        '--o-focus: #4fb894;',
        '--o-veil: rgba(18, 20, 19, 0.5);',
        '--o-shadow: 0 1px 2px rgba(0, 0, 0, 0.3), 0 16px 40px rgba(0, 0, 0, 0.4);'
    ].join(' ');

    function overlayHostRule(zIndex, pointerEvents = 'auto') {
        return [
            `:host { all: initial; position: fixed; inset: 0; z-index: ${zIndex}; pointer-events: ${pointerEvents}; ${OVERLAY_TOKENS} }`,
            `@media (prefers-color-scheme: dark) { :host { ${OVERLAY_DARK_TOKENS} } }`
        ].join('\n');
    }

    // The veil and panel shared by every overlay. Anything specific to one
    // overlay is appended after these. The veil only softens the page: it says
    // "hands off for a moment" without hiding where you are.
    const OVERLAY_BASE_RULES = Object.freeze([
        '.overlay { box-sizing: border-box; display: flex; align-items: center; justify-content: center; width: 100vw; height: 100vh; padding: 16px; background: var(--o-veil); }',
        '.card { box-sizing: border-box; display: flex; flex-direction: column; width: min(360px, calc(100vw - 32px)); padding: 20px; border-radius: 14px; background: var(--o-panel); color: var(--o-text); box-shadow: var(--o-shadow); font-family: var(--o-font); font-size: 14px; line-height: 1.5; text-align: left; -webkit-font-smoothing: antialiased; animation: o-in 220ms var(--o-ease) both; }',
        '.head { display: flex; align-items: center; gap: 12px; }',
        '.head svg { display: block; flex: 0 0 auto; }',
        '.title { margin: 0; font-size: 15px; font-weight: 600; line-height: 1.35; letter-spacing: -0.005em; color: var(--o-text); }',
        '.description { margin: 0; font-size: 14px; font-weight: 400; line-height: 1.5; color: var(--o-muted); }',
        '.button { box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 16px; border: 0; border-radius: 8px; background: var(--o-action); color: var(--o-action-text); font-family: var(--o-font); font-size: 14px; font-weight: 600; line-height: 1; cursor: pointer; transition: background-color 160ms var(--o-ease); }',
        '.button:hover { background: var(--o-action-hover); }',
        '.button:focus-visible, .close-button:focus-visible { outline: 2px solid var(--o-focus); outline-offset: 2px; }',
        '.card:focus { outline: none; }',
        '@keyframes o-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }',
        '@media (prefers-reduced-motion: reduce) { .card { animation: none; } }'
    ]);

    // Keyword weights for locating a service's MPASSid entry point when it has
    // no stable selector. Every service labels the control differently -
    // "Kayta MPASSid:ta", "MPASSid:lla", "With MPASSid", "Med MPASSid" - but
    // they all contain the product name somewhere in the text or the href.
    const MPASS_SCORE_RULES = Object.freeze([
        { match: 'kayta mpassid:ta', points: 120 },
        { match: '\u00e4yt\u00e4 mpassid', points: 120 },
        { match: 'mpassid', points: 90 },
        // Not "kompassi", which also has it inside.
        { match: /(?<![ck]o)mpass/, points: 60 }
    ]);

    // ---------------------------------------------------------------------
    // Login-flow bookkeeping
    //
    // The MPASSid proxy and the school's ADFS page are shared by every service
    // and are also reachable from unrelated sites, so before automating them we
    // need evidence that the user actually came from a service we handle. The
    // referrer covers most cases; this short-lived flag covers the rest (some
    // hops strip the referrer entirely).
    // ---------------------------------------------------------------------

    async function markLoginFlow(extensionApi, serviceId) {
        try {
            await extensionApi.storage.local.set({
                loginFlow: { service: serviceId, startedAt: Date.now() }
            });
            return true;
        } catch (e) {
            console.warn('Oikotie: Failed to store login flow flag', e);
            return false;
        }
    }

    async function clearLoginFlow(extensionApi) {
        try {
            await extensionApi.storage.local.set({ loginFlow: null });
        } catch (e) {}
    }

    // Tells the background script a sign-in is on its way to the school, for the
    // time saved in the popup. The page is about to be replaced, so the counting
    // itself happens there; nothing here waits for it or can fail because of it.
    function countSignIn(serviceId) {
        try {
            const api = globalThis.chrome || globalThis.browser;
            api.runtime.sendMessage({ action: 'countSignIn', serviceId }, () => void api.runtime.lastError);
        } catch (e) {}
    }

    async function getRecentLoginFlow(extensionApi, maxAgeMs = FLOW_MAX_AGE_MS) {
        try {
            const { loginFlow } = await extensionApi.storage.local.get({ loginFlow: null });
            if (!loginFlow || !loginFlow.startedAt) {
                return null;
            }
            if (Date.now() - loginFlow.startedAt >= maxAgeMs) {
                return null;
            }
            return loginFlow;
        } catch (e) {
            return null;
        }
    }

    function referrerIncludesServiceHost() {
        try {
            return includesServiceHost(document.referrer || '');
        } catch (e) {
            return false;
        }
    }

    function serviceIdFromReferrer() {
        try {
            return getServiceIdFromValue(document.referrer || '');
        } catch (e) {
            return null;
        }
    }

    // Identify the originating service on a shared page (MPASSid proxy, ADFS).
    // Query parameters carry the return URL on most hops, which is the most
    // reliable signal; referrer and the stored flag are the fallbacks.
    async function detectFlowService(extensionApi) {
        try {
            const params = new URLSearchParams(window.location.search);
            for (const [key, value] of params.entries()) {
                const id = getServiceIdFromValue(`${key}=${value}`);
                if (id) {
                    return id;
                }
            }
        } catch (e) {}

        const fromReferrer = serviceIdFromReferrer();
        if (fromReferrer) {
            return fromReferrer;
        }

        const flow = await getRecentLoginFlow(extensionApi);
        return flow ? flow.service : null;
    }


    // How far this login has come: 0 the service, 1 MPASSid, 2 the school. The
    // panel's bar only ever moves forward, but the route does not: Nova and
    // Studeo change views in place, and after the school the browser passes
    // through MPASSid and the service once more on the way back. So the
    // furthest step is remembered across pages, with the time it was reached,
    // which lets the bar carry on filling where the last page left it.
    //
    // Coming back to the service within half a minute of the last page is the
    // way back. Later than that it is a new login, which starts over.
    const RETURN_MAX_AGE_MS = 30 * 1000;
    let progress = null;

    function progressKey(serviceId) {
        return `loginProgress_${serviceId}`;
    }

    // Where the page itself sits on the route.
    function getPageStep() {
        const host = (window.location.hostname || '').toLowerCase();
        if (host === services.MPASS_PROXY_HOST) return 1;
        return services.getServiceForHost?.(host) ? 0 : 2;
    }

    async function loadProgress(extensionApi, serviceId) {
        if (!serviceId) return;
        try {
            const key = progressKey(serviceId);
            const saved = (await extensionApi.storage.local.get({ [key]: null }))[key];
            const maxAge = getPageStep() === 0 ? RETURN_MAX_AGE_MS : FLOW_MAX_AGE_MS;
            const current = saved && Date.now() - saved.touchedAt < maxAge
                ? { step: saved.step, stepAt: saved.stepAt }
                : null;
            // A view change with the panel up: what it shows already is newer.
            if (loading && progress && progress.step >= (current ? current.step : 0)) return;
            progress = current;
        } catch (e) {}
    }

    function storeProgress(serviceId, value) {
        try {
            const api = globalThis.browser || globalThis.chrome;
            Promise.resolve(api.storage.local.set({ [progressKey(serviceId)]: value })).catch(() => {});
        } catch (e) {}
    }

    function advanceProgress(serviceId, step) {
        if (!progress || step > progress.step) {
            progress = { step, stepAt: Date.now() };
        }
        storeProgress(serviceId, { ...progress, touchedAt: Date.now() });
        return progress.step;
    }

    function resetProgress() {
        progress = null;
        if (loading && loading.trail) storeProgress(loading.trail.serviceId, null);
    }

    // ---------------------------------------------------------------------
    // Guard rails
    //
    // Every login hop depends on someone else's server. When one of them is
    // slow, down or changed, Oikotie must say so and get out of the way, never
    // sit on top of the page or keep clicking. Three rules:
    //
    //   - The panel says which site is slow after a few seconds and offers
    //     "Sign in myself", which stops Oikotie on this tab for a while.
    //   - A step that runs out of time turns the panel into a plain message
    //     (no veil, nothing blocked) instead of vanishing without a word.
    //   - A tab that keeps coming back to the same page is a loop (a login
    //     that bounces, a password the school keeps rejecting): stop clicking.
    //
    // Timings can be shortened by tests through window.__oikotieTiming.
    // ---------------------------------------------------------------------

    const TIMING = Object.assign({
        slowMs: 8000,
        overlayMaxMs: 75000,
        pauseMs: 3 * 60 * 1000,
        loopWindowMs: 3 * 60 * 1000,
        loopMaxClicks: 6
    }, (typeof window !== 'undefined' && window.__oikotieTiming) || {});

    const PAUSE_KEY = 'oikotie-paused-until';
    const CLICKS_KEY = 'oikotie-clicks';
    const REPORT_URL = 'https://oikotie.app/ongelma';

    let automationStopped = false;
    const stopListeners = new Set();

    function readSession(key) {
        try { return window.sessionStorage.getItem(key); } catch (e) { return null; }
    }

    function writeSession(key, value) {
        try { window.sessionStorage.setItem(key, value); } catch (e) {}
    }

    // Stopped on this page, or paused on this tab by "Sign in myself" or a
    // failure a moment ago (sessionStorage is per tab and per site).
    function isAutomationPaused() {
        if (automationStopped) {
            return true;
        }
        const until = Number(readSession(PAUSE_KEY) || 0);
        return until > Date.now();
    }

    function onAutomationStop(listener) {
        stopListeners.add(listener);
        return () => stopListeners.delete(listener);
    }

    function stopAutomation({ pause = true } = {}) {
        automationStopped = true;
        if (pause) {
            writeSession(PAUSE_KEY, String(Date.now() + TIMING.pauseMs));
        }
        for (const listener of Array.from(stopListeners)) {
            try { listener(); } catch (e) {}
        }
        stopListeners.clear();
    }

    // Count Oikotie's own clicks on this tab and site. More than a normal login
    // ever needs, inside a few minutes, means the flow is going round in
    // circles. `limit` lets a page be stricter (the school's Sign in button:
    // a rejected password must never be retried over and over).
    function recentClickCount() {
        let clicks = [];
        try { clicks = JSON.parse(readSession(CLICKS_KEY) || '[]'); } catch (e) {}
        const since = Date.now() - TIMING.loopWindowMs;
        return clicks.filter((at) => typeof at === 'number' && at > since);
    }

    function allowAutomatedClick({ limit = TIMING.loopMaxClicks } = {}) {
        if (isAutomationPaused()) {
            return false;
        }
        const clicks = recentClickCount();
        if (clicks.length >= limit) {
            console.log('Oikotie: This tab keeps coming back to the same page; stopping');
            stopAutomation();
            failLoadingOverlay('loop');
            return false;
        }
        clicks.push(Date.now());
        writeSession(CLICKS_KEY, JSON.stringify(clicks));
        return true;
    }

    // ---------------------------------------------------------------------
    // Settings
    // ---------------------------------------------------------------------

    async function getSettings(extensionApi) {
        const defaults = {
            autoLoginEnabled: true,
            schoolSupported: true,
            schoolName: '',
            adfsDomain: '',
            servicesEnabled: services.DEFAULT_SERVICES_ENABLED || {},
            novaRole: services.DEFAULT_NOVA_ROLE || 'student',
            studeoLevel: services.DEFAULT_STUDEO_LEVEL || 'secondary'
        };

        try {
            const stored = await extensionApi.storage.sync.get(defaults);
            // A partially-populated servicesEnabled object (written by an older
            // version, or after adding a service) must not read as "disabled"
            // for the services it does not mention.
            if (typeof stored.schoolName !== 'string') stored.schoolName = '';
            stored.servicesEnabled = Object.assign(
                {},
                defaults.servicesEnabled,
                stored.servicesEnabled || {}
            );
            return stored;
        } catch (error) {
            // Usually a tab left open while the extension updated: this old copy
            // is cut off from it and can't know the settings. Stay out of the way
            // instead of claiming that no school is chosen.
            console.error('Oikotie: Error reading settings', error);
            return { ...defaults, autoLoginEnabled: false };
        }
    }

    // Auto-login runs when it is on globally and this particular service has
    // not been switched off. It does not depend on the school being supported:
    // the service and MPASSid steps work for any school MPASSid lists. Only the
    // last step, on the school's own login page, needs a known AD FS address,
    // and the background script registers that one for supported schools only.
    async function isAutomationEnabled(extensionApi, serviceId) {
        if (isAutomationPaused()) {
            console.log('Oikotie: Paused on this tab for a moment, leaving the page alone');
            return false;
        }
        const settings = await getSettings(extensionApi);
        if (!settings.autoLoginEnabled) {
            return false;
        }
        if (serviceId && settings.servicesEnabled[serviceId] === false) {
            return false;
        }
        stopWhenSwitchedOff(extensionApi, serviceId);
        await loadProgress(extensionApi, serviceId);
        return true;
    }

    // Switching Oikotie or the service off in the popup counts at once, also on
    // a page that is already waiting for its button.
    let switchServiceId;
    let stoppedBySwitch = false;

    function stopWhenSwitchedOff(extensionApi, serviceId) {
        const watching = switchServiceId !== undefined;
        switchServiceId = serviceId || null;
        if (watching) return;
        extensionApi.storage.onChanged?.addListener(async (changes, area) => {
            if (area !== 'sync' || !(changes.autoLoginEnabled || changes.servicesEnabled)) return;
            const settings = await getSettings(extensionApi);
            const off = !settings.autoLoginEnabled || settings.servicesEnabled[switchServiceId] === false;
            if (off && !automationStopped) {
                stoppedBySwitch = true;
                stepAside();
            } else if (!off && stoppedBySwitch) {
                stoppedBySwitch = false;
                automationStopped = false;
            }
        });
    }

    function stepAside() {
        stopAutomation({ pause: false });
        hideLoadingOverlay();
        removeElementWithFade(HINT_OVERLAY_ID);
    }

    // Back brings the page up exactly as it was left, panel and all. The user
    // chose to come back, so the page is theirs.
    window.addEventListener('pageshow', (event) => {
        if (event.persisted) stepAside();
    });

    // ---------------------------------------------------------------------
    // DOM helpers
    // ---------------------------------------------------------------------

    function normalizeText(value) {
        return (value || '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function isVisible(element) {
        if (!element) {
            return false;
        }

        const style = window.getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
            return false;
        }

        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    }

    const CLICKABLE_SELECTOR = 'a, button, [role="button"], input[type="button"], input[type="submit"], [onclick], [tabindex]';

    function findClickableAncestor(element) {
        if (!element) {
            return null;
        }
        return element.closest(CLICKABLE_SELECTOR) || element;
    }

    // Guards against clicking a page-sized wrapper that happens to contain the
    // text we searched for.
    function isLikelyContainer(element) {
        if (!element) {
            return true;
        }
        const id = normalizeText(element.id || '');
        const className = normalizeText(typeof element.className === 'string' ? element.className : '');
        const containerTokens = ['wrapper', 'container', 'content', 'main', 'layout', 'page'];
        if (containerTokens.some((token) => id === token || className.includes(token))) {
            return true;
        }

        const rect = element.getBoundingClientRect();
        const viewportArea = Math.max(1, window.innerWidth * window.innerHeight);
        const elementArea = rect.width * rect.height;
        return elementArea > viewportArea * 0.35;
    }

    function isOwnOverlay(element) {
        return Boolean(
            element &&
            typeof element.id === 'string' &&
            element.id.startsWith(OVERLAY_ID_PREFIX)
        );
    }

    function pickTopmostAtCenter(element) {
        const rect = element.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        if (centerX < 0 || centerY < 0 || centerX > window.innerWidth || centerY > window.innerHeight) {
            return element;
        }

        // Our own loading overlay covers the whole viewport, so elementFromPoint
        // would hand back the overlay and the synthetic click would land there
        // instead of on the login link. Walk the hit-test stack past it.
        const stack = typeof document.elementsFromPoint === 'function'
            ? document.elementsFromPoint(centerX, centerY)
            : [document.elementFromPoint(centerX, centerY)];

        for (const candidate of stack) {
            if (!candidate || isOwnOverlay(candidate)) {
                continue;
            }

            // Only accept the hit-test result when it is actually related to the
            // element we meant to click. An unrelated element on top - a cookie
            // banner, a chat widget - must not steal the click: dispatching the
            // event straight at the intended target still reaches its own
            // handler, which is far better than activating something else.
            if (candidate === element || element.contains(candidate) || candidate.contains(element)) {
                return findClickableAncestor(candidate) || candidate;
            }

            return element;
        }

        return element;
    }

    // Returns true when the page's own handler consumed the click (it cancels
    // the event), which means it has already started navigating and we must not
    // navigate on top of it.
    function dispatchUserClick(target) {
        target.focus && target.focus();
        target.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true, view: window }));
        target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
        target.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));

        // One click, not two: a second one starts the sign-in over again.
        if (typeof target.click !== 'function') {
            return !target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        }
        let clickEvent = null;
        const catchClick = (event) => { clickEvent = event; };
        window.addEventListener('click', catchClick, { capture: true, once: true });
        target.click();
        window.removeEventListener('click', catchClick, true);
        return Boolean(clickEvent && clickEvent.defaultPrevented);
    }

    // Click `element` the way a user would. `rewriteHref` lets a caller adjust
    // the URL used for the manual-navigation fallback (Kampus needs to carry
    // its `goto` parameter across as RelayState).
    // `leavesSite` is false for a control that only opens the next view of the
    // same service.
    function clickElement(element, { rewriteHref, leavesSite = true } = {}) {
        if (!allowAutomatedClick()) {
            return false;
        }
        const clicked = clickElementUnguarded(element, { rewriteHref });
        if (clicked) {
            markOverlayStepDone({ leavesSite });
        }
        return clicked;
    }

    function clickElementUnguarded(element, { rewriteHref } = {}) {
        const target = findClickableAncestor(element);
        if (!target) {
            console.warn('Oikotie: No clickable ancestor found');
            return false;
        }

        if (!isVisible(target)) {
            console.warn('Oikotie: Target not visible');
            return false;
        }

        try {
            target.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        } catch (e) {}

        try {
            const topmost = pickTopmostAtCenter(target);
            const clickTarget = topmost || target;
            const handledByPage = dispatchUserClick(clickTarget);

            if (!handledByPage && target.tagName === 'A' && target.href) {
                const targetHref = typeof rewriteHref === 'function'
                    ? rewriteHref(target.href)
                    : target.href;

                let unloading = false;
                const markUnloading = () => { unloading = true; };
                window.addEventListener('beforeunload', markUnloading, { once: true });
                window.addEventListener('pagehide', markUnloading, { once: true });

                setTimeout(() => {
                    if (unloading) {
                        return;
                    }
                    try {
                        window.location.href = targetHref;
                    } catch (e) {
                        console.error('Oikotie: Navigation failed', e);
                    }
                }, 400);
            }

            return true;
        } catch (error) {
            console.error('Oikotie: Click failed', error);
            try {
                target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
                return true;
            } catch (dispatchError) {
                console.error('Oikotie: Fallback click failed', dispatchError);
                return false;
            }
        }
    }

    function getDescendantImageAlt(element) {
        try {
            const image = element.querySelector && element.querySelector('img[alt]');
            return image ? image.getAttribute('alt') : '';
        } catch (e) {
            return '';
        }
    }

    // Score every visible control against a set of weighted keyword rules and
    // return the best match. Used when a service renders its MPASSid entry
    // point without a stable selector.
    //
    // `rules` is an array of { match: string|RegExp, points: number }. A control
    // that matches no rule is never returned: scoring only clickability made
    // this happily click a footer link while the SPA was still rendering.
    function findBestScoredControl(rules) {
        const controls = document.querySelectorAll(`${CLICKABLE_SELECTOR}, div, span`);
        const ranked = [];

        for (const element of controls) {
            // Score on cheap string reads first. Resolving the clickable
            // ancestor and measuring visibility both force layout, and running
            // that over every node on the page - several times a second, for as
            // long as the timeout allows - is enough to make a heavy login SPA
            // stutter. Only candidates that already look right pay that cost.
            const attr = (name) => normalizeText(
                element.getAttribute && element.getAttribute(name)
            );

            const haystack = [
                normalizeText(element.textContent || element.value || ''),
                normalizeText(element.id || ''),
                normalizeText(typeof element.className === 'string' ? element.className : ''),
                attr('href'),
                attr('aria-label'),
                attr('title'),
                normalizeText(getDescendantImageAlt(element))
            ].join(' | ');

            let score = 0;
            let matchedAnyRule = false;

            for (const rule of rules) {
                const matched = rule.match instanceof RegExp
                    ? rule.match.test(haystack)
                    : haystack.includes(String(rule.match).toLowerCase());
                if (matched) {
                    score += rule.points;
                    if (rule.points > 0) {
                        matchedAnyRule = true;
                    }
                }
            }

            if (!matchedAnyRule) {
                continue;
            }

            const clickable = findClickableAncestor(element);
            if (!clickable || !isVisible(clickable)) {
                continue;
            }

            if (clickable.matches('a, button, [role="button"], input[type="button"], input[type="submit"]')) {
                score += 30;
            }
            if (isLikelyContainer(clickable)) {
                score -= 100;
            }

            if (score > 0) {
                ranked.push({ element: clickable, score });
            }
        }

        ranked.sort((a, b) => b.score - a.score);
        return ranked.length > 0 ? ranked[0].element : null;
    }

    // Resolve a target using CSS selectors first (ordered most to least
    // specific), then fall back to keyword scoring.
    function findTarget({ selectors = [], scoreRules = null, filter = null }) {
        for (const selector of selectors) {
            let candidates;
            try {
                candidates = document.querySelectorAll(selector);
            } catch (e) {
                continue;
            }
            for (const candidate of candidates) {
                if (!isVisible(candidate)) {
                    continue;
                }
                if (typeof filter === 'function' && !filter(candidate)) {
                    continue;
                }
                return candidate;
            }
        }

        if (scoreRules && scoreRules.length > 0) {
            const scored = findBestScoredControl(scoreRules);
            if (scored && (typeof filter !== 'function' || filter(scored))) {
                return scored;
            }
        }

        return null;
    }

    // Wait for a target to appear and click it.
    //
    // These login pages are single-page apps: at document_end the DOM is often
    // still a "Loading..." placeholder and the real control is rendered seconds
    // later. On a slow connection - or when several tabs opened from a bookmark
    // folder fight over bandwidth - that can take well over twenty seconds, so
    // the budget is generous and driven by both a MutationObserver and a poll.
    // `overlayMessage` + `overlayMode` control the "Logging in…" overlay:
    //
    //   'immediate' - show it right away. Correct on pages that only ever exist
    //                 when logged out, such as a dedicated login page.
    //   'onFound'   - show it only once the target actually turns up. Correct on
    //                 pages that double as the signed-in app: Nova and Studeo
    //                 both serve their dashboard from the same path they serve
    //                 the login page from, and covering a working dashboard
    //                 with a spinner for the whole timeout would be wrong.
    //
    // `clickUntilLeaving` is for a server-rendered button that shows before the
    // page's own code is ready to answer it: such a click is simply lost. The
    // button is clicked again, less and less often, until the browser starts to
    // leave.
    // Only for controls that leave at once when they do work.
    //
    // A dedicated login page is worth waiting a long time for - a throttled
    // connection can take over twenty seconds just to render the button. An
    // ambiguous page is not: there, a timeout is the normal outcome for a
    // signed-in user, and watching the DOM of an app they are actively using
    // for the full budget is pure waste.
    const DEDICATED_PAGE_TIMEOUT_MS = 60000;
    const AMBIGUOUS_PAGE_TIMEOUT_MS = 20000;

    function waitForTargetAndClick(spec, {
        timeoutMs = DEDICATED_PAGE_TIMEOUT_MS,
        pollIntervalMs = 500,
        rewriteHref,
        leavesSite = true,
        clickUntilLeaving = false,
        onGiveUp,
        onTargetFound,
        overlayMessage = null,
        overlayMode = 'immediate'
    } = {}) {
        if (isAutomationPaused()) {
            return () => {};
        }

        let overlayShown = false;
        let announcedTarget = false;
        const ensureOverlay = () => {
            if (overlayMessage && !overlayShown) {
                showLoadingOverlay(overlayMessage);
                overlayShown = true;
            }
            // Fires once, the moment we are sure this really is a login page.
            // Callers use it to record the login flow, which must not happen on
            // a page that merely might have been one.
            if (!announcedTarget) {
                announcedTarget = true;
                if (typeof onTargetFound === 'function') {
                    try { onTargetFound(); } catch (e) {}
                }
            }
        };

        if (overlayMessage && overlayMode === 'immediate') {
            ensureOverlay();
        }

        const tryClick = () => {
            const target = findTarget(spec);
            if (!target) {
                return false;
            }
            ensureOverlay();
            return clickElement(target, { rewriteHref, leavesSite });
        };

        // Before the click: a page that is ready starts leaving right away.
        let leaving = false;
        if (clickUntilLeaving) {
            const markLeaving = () => { leaving = true; };
            window.addEventListener('beforeunload', markLeaving, { once: true });
            window.addEventListener('pagehide', markLeaving, { once: true });
        }

        const clicked = tryClick();

        let observer = null;
        let poll = null;
        let again = null;

        const stopClickingAgain = () => {
            clearTimeout(again);
            window.removeEventListener('beforeunload', stopClickingAgain);
            window.removeEventListener('pagehide', stopClickingAgain);
        };

        const stopWatching = () => {
            if (observer) {
                observer.disconnect();
                observer = null;
            }
            if (poll) {
                clearInterval(poll);
                poll = null;
            }
        };

        // The timeout keeps running even after a successful click: if the click
        // somehow does not navigate, it still clears the overlay so the user is
        // not left staring at a spinner over a perfectly usable login form.
        const giveUpTimer = setTimeout(() => {
            stopClickingAgain();
            if (observer || poll) {
                stopWatching();
                if (typeof onGiveUp === 'function') {
                    onGiveUp();
                }
            }
            // Still here with the panel up: either the control never turned
            // up or the click led nowhere. Say so rather than vanish.
            failLoadingOverlay();
        }, timeoutMs);

        // Cancelling from outside means this step is obsolete - the app routed
        // to the next one. Drop the timer too: left running, it would fire
        // mid-login and tear down the *next* step's spinner.
        const cancel = () => {
            clearTimeout(giveUpTimer);
            stopWatching();
            stopClickingAgain();
        };
        onAutomationStop(cancel);

        const clickAgainUntilLeaving = () => {
            if (!clickUntilLeaving || leaving) {
                return;
            }
            window.addEventListener('beforeunload', stopClickingAgain);
            window.addEventListener('pagehide', stopClickingAgain);
            const waits = [1500, 3000, 5000, 8000, 12000];
            const schedule = () => {
                if (!waits.length) return;
                again = setTimeout(() => {
                    const target = findTarget(spec);
                    if (isAutomationPaused()) return;
                    if (target) {
                        console.log('Oikotie: The page did not answer the click, clicking again');
                        target.click();
                    }
                    schedule();
                }, waits.shift());
            };
            schedule();
        };

        const attempt = () => {
            if (tryClick()) {
                stopWatching();
                clickAgainUntilLeaving();
            }
        };

        if (clicked) {
            clickAgainUntilLeaving();
            return cancel;
        }

        observer = new MutationObserver(attempt);
        observer.observe(document.documentElement, { childList: true, subtree: true });
        poll = setInterval(attempt, pollIntervalMs);

        return cancel;
    }

    // Watch for in-page route changes.
    //
    // Nova and Studeo are both single-page apps: moving from the role picker to
    // the MPASSid button, or from the login page to the grade picker, never
    // loads a new document, so the content script is injected exactly once and
    // has to notice the rest of the journey itself.
    //
    // Polling is the mechanism rather than a patched history.pushState: a
    // content script runs in an isolated world, so reassigning history methods
    // there never sees the page's own calls.
    function observeLocationChanges(callback, { intervalMs = 400 } = {}) {
        let lastHref = window.location.href;

        const fire = () => {
            if (window.location.href === lastHref) {
                return;
            }
            lastHref = window.location.href;
            try {
                callback(lastHref);
            } catch (error) {
                console.error('Oikotie: Route change handler failed', error);
            }
        };

        window.addEventListener('popstate', fire);
        window.addEventListener('hashchange', fire);
        const timer = setInterval(fire, intervalMs);

        return () => {
            clearInterval(timer);
            window.removeEventListener('popstate', fire);
            window.removeEventListener('hashchange', fire);
        };
    }

    // Drive a single-page-app login flow: run `handler` for the current route,
    // then again after every in-page navigation. The handler is given a chance
    // to tear down whatever it started for the previous route first, and never
    // runs twice for the same URL.
    function runForEachRoute(handler) {
        let cancelCurrent = null;
        let lastHandled = null;

        const runOnce = async () => {
            const href = window.location.href;
            if (href === lastHandled) {
                return;
            }
            const isRouteChange = lastHandled !== null;
            lastHandled = href;

            if (typeof cancelCurrent === 'function') {
                try { cancelCurrent(); } catch (e) {}
                cancelCurrent = null;
            }
            if (isRouteChange) {
                // An in-page route change is progress: restart the panel's
                // clock and show where we are now.
                refreshLoadingOverlay();
            }

            try {
                cancelCurrent = await handler();
            } catch (error) {
                console.error('Oikotie: Route handler failed', error);
            }
        };

        runWhenReady(runOnce);
        observeLocationChanges(runOnce);
    }

    // ---------------------------------------------------------------------
    // Overlays
    // ---------------------------------------------------------------------

    function removeElementWithFade(elementOrId, durationMs = 250) {
        try {
            const element = typeof elementOrId === 'string'
                ? document.getElementById(elementOrId)
                : elementOrId;

            if (!element) {
                return false;
            }

            element.style.opacity = '0';
            element.style.transition = 'opacity 0.2s ease';
            setTimeout(() => {
                try {
                    element.remove();
                } catch (e) {}
            }, durationMs);
            return true;
        } catch (e) {
            return false;
        }
    }

    function createShadowHost(id, { zIndex = 2147483646, pointerEvents = 'auto' } = {}) {
        if (document.getElementById(id)) {
            return null;
        }

        const host = document.createElement('div');
        host.id = id;
        host.style.position = 'fixed';
        host.style.inset = '0';
        host.style.zIndex = String(zIndex);
        host.style.pointerEvents = pointerEvents;

        const shadowRoot = host.attachShadow({ mode: 'open' });
        return { host, shadowRoot };
    }

    function appendShadowStyles(shadowRoot, rules) {
        const style = document.createElement('style');
        style.textContent = Array.isArray(rules) ? rules.join('\n') : String(rules || '');
        shadowRoot.appendChild(style);
        return style;
    }

    const SVG_NS = 'http://www.w3.org/2000/svg';

    function createSvg(tagName, attributes) {
        const element = document.createElementNS(SVG_NS, tagName);
        for (const [name, value] of Object.entries(attributes || {})) {
            element.setAttribute(name, String(value));
        }
        return element;
    }

    // The Oikotie mark, as in ui/icons/icon.svg: an O whose corner is cut by
    // the shortcut.
    function createMarkSvg(size) {
        const svg = createSvg('svg', { width: size, height: size, viewBox: '0 0 32 32', 'aria-hidden': 'true' });
        svg.appendChild(createSvg('rect', { width: 32, height: 32, rx: 8, fill: '#0f2e27' }));
        svg.appendChild(createSvg('path', { d: 'M16 7.5A8.5 8.5 0 1 0 24.5 16', fill: 'none', stroke: '#f3f5f1', 'stroke-width': 4, 'stroke-linecap': 'round' }));
        svg.appendChild(createSvg('path', { d: 'M16 7.5L24.5 16', stroke: '#c6f24e', 'stroke-width': 4, 'stroke-linecap': 'round' }));
        return svg;
    }

    // Registers the brand face for the overlays. A FontFace added to the
    // document also applies inside shadow roots. The bytes come from the
    // background script (see getOverlayFont there) and are handed over as an
    // ArrayBuffer, so neither the page's CSP nor web_accessible_resources is
    // involved. Best effort: on any failure the overlays keep the system stack.
    let overlayFontRequested = false;

    function loadOverlayFont() {
        if (overlayFontRequested) {
            return;
        }
        overlayFontRequested = true;

        try {
            // chrome.* takes callbacks in both Chrome and Firefox; browser.*
            // in Firefox would ignore one.
            const api = globalThis.chrome || globalThis.browser;
            if (!api?.runtime?.sendMessage || typeof FontFace !== 'function' || !document.fonts) {
                return;
            }
            api.runtime.sendMessage({ action: 'getOverlayFont' }, (response) => {
                try {
                    if (api.runtime.lastError || !response?.font) {
                        return;
                    }
                    const binary = atob(response.font);
                    const bytes = new Uint8Array(binary.length);
                    for (let i = 0; i < binary.length; i++) {
                        bytes[i] = binary.charCodeAt(i);
                    }
                    const face = new FontFace(OVERLAY_FONT_FAMILY, bytes.buffer, { weight: '400 900' });
                    face.load().then((loaded) => document.fonts.add(loaded)).catch(() => {});
                } catch (e) {}
            });
        } catch (e) {}
    }

    // Material Symbols Rounded paths (Apache 2.0), as in ui/icons.js.
    const ICON_PATHS = Object.freeze({
        close: 'M480-424 284-228q-11 11-28 11t-28-11q-11-11-11-28t11-28l196-196-196-196q-11-11-11-28t11-28q11-11 28-11t28 11l196 196 196-196q11-11 28-11t28 11q11 11 11 28t-11 28L536-480l196 196q11 11 11 28t-11 28q-11 11-28 11t-28-11L480-424Z',
        arrow_forward: 'M647-440H200q-17 0-28.5-11.5T160-480q0-17 11.5-28.5T200-520h447L451-716q-12-12-11.5-28t12.5-28q12-11 28-11.5t28 11.5l264 264q6 6 8.5 13t2.5 15q0 8-2.5 15t-8.5 13L508-188q-11 11-27.5 11T452-188q-12-12-12-28.5t12-28.5l195-195Z'
    });

    function createIcon(name, size = 20) {
        const svg = createSvg('svg', { width: size, height: size, viewBox: '0 -960 960 960', 'aria-hidden': 'true', fill: 'currentColor' });
        svg.appendChild(createSvg('path', { d: ICON_PATHS[name] }));
        return svg;
    }

    // Where the current page sits in the service -> MPASSid -> school login
    // route. Null when the service is unknown, in which case the overlay shows
    // no trail rather than a wrong one. `forceStep` is for the preview page.
    function getLoginTrail(serviceId, forceStep) {
        const host = (window.location.hostname || '').toLowerCase();
        const pageService = typeof services.getServiceForHost === 'function'
            ? services.getServiceForHost(host)
            : null;

        const id = (services.SERVICES || {})[serviceId] ? serviceId : pageService && pageService.id;
        const service = (services.SERVICES || {})[id] || pageService;
        if (!service) {
            return null;
        }
        // `at` is the site being waited on, `activeStep` what the bar shows:
        // on the way back from the school they differ.
        const labels = [service.name, 'MPASSid', 'Koulu'];
        if (Number.isInteger(forceStep)) {
            return { serviceId: null, at: forceStep, activeStep: forceStep, labels };
        }
        const at = getPageStep();
        return { serviceId: id, at, activeStep: advanceProgress(id, at), labels };
    }

    function translateLater(node, key) {
        // i18n.js is loaded ahead of this script in every content script.
        if (typeof getLanguage === 'function' && typeof t === 'function') {
            getLanguage().then((lang) => {
                node.textContent = t(lang, key);
            }).catch(() => {});
        }
    }

    // The sign-in panel: the mark, one line saying what is happening, and the
    // route as three steps. Past steps are filled, the current one fills
    // slowly and settles, never loops: each hop is a fresh page, and a bar
    // that starts over on every page would read as going backwards.
    // `serviceId` names the flow on pages that do not belong to a service
    // (MPASSid, the school login); on a service's own pages it is inferred.
    // The panel's state while it is up: which step it shows, its clocks, and
    // whether it has turned into a failure message.
    let loading = null;
    let overlayLang = 'fi';
    if (typeof getLanguage === 'function') {
        getLanguage().then((lang) => { overlayLang = lang; }).catch(() => {});
    }

    function tr(key) {
        return typeof t === 'function' ? t(overlayLang, key) : key;
    }

    // The site the user is waiting on, by name: the active step of the trail,
    // else whatever this page is.
    function waitingOnName() {
        const trail = loading && loading.trail;
        if (trail) {
            return trail.at >= trail.labels.length - 1 ? tr('commonSchoolPage') : trail.labels[trail.at];
        }
        const host = (window.location.hostname || '').toLowerCase();
        if (host === services.MPASS_PROXY_HOST) {
            return 'MPASSid';
        }
        const service = typeof services.getServiceForHost === 'function' ? services.getServiceForHost(host) : null;
        return service ? service.name : tr('commonSchoolPage');
    }

    function renderSteps() {
        if (!loading) return;
        const old = loading.card.querySelector('.steps');
        if (old) old.remove();
        const trail = loading.trail;
        if (!trail) return;
        const row = document.createElement('div');
        row.className = 'steps';
        trail.labels.forEach((text, index) => {
            const state = index < trail.activeStep ? 'done' : index === trail.activeStep ? 'active' : 'pending';
            const step = document.createElement('div');
            step.className = `step ${state}`;
            if (state === 'active') step.setAttribute('aria-current', 'step');
            const bar = document.createElement('div');
            bar.className = 'bar';
            if (state === 'active' && trail.serviceId && progress) {
                // Pick the fill up where the last page left it.
                bar.style.setProperty('--o-delay', `${120 - (Date.now() - progress.stepAt)}ms`);
            }
            const stepLabel = document.createElement('div');
            stepLabel.className = 'label';
            stepLabel.textContent = text;
            if (index === trail.labels.length - 1) translateLater(stepLabel, 'commonStepSchool');
            step.append(bar, stepLabel);
            row.appendChild(step);
        });
        loading.head.after(row);
    }

    // Three dots taking turns: something is happening. Timed off the clock, so
    // the next page's panel picks the rhythm up instead of starting it over.
    function createDots() {
        const dots = document.createElement('span');
        dots.className = 'dots';
        dots.setAttribute('aria-hidden', 'true');
        const offset = Date.now() % 1200;
        for (let i = 0; i < 3; i++) {
            const dot = document.createElement('i');
            dot.style.animationDelay = `${i * 160 - offset - 1200}ms`;
            dots.appendChild(dot);
        }
        return dots;
    }

    function clearClocks() {
        if (!loading) return;
        clearTimeout(loading.slowTimer);
        clearTimeout(loading.maxTimer);
    }

    function startClock() {
        if (!loading) return;
        clearClocks();
        const slow = loading.card.querySelector('.slow');
        if (slow) slow.remove();
        loading.slowTimer = setTimeout(showSlowNote, TIMING.slowMs);
        loading.maxTimer = setTimeout(() => failLoadingOverlay(), TIMING.overlayMaxMs);
    }

    function showSlowNote() {
        if (!loading || loading.status !== 'loading' || loading.card.querySelector('.slow')) return;
        const row = document.createElement('div');
        row.className = 'slow';
        const note = document.createElement('p');
        note.className = 'description';
        note.textContent = tr('commonSlow').replace('{name}', waitingOnName());
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'text-button';
        button.textContent = tr('commonSignInMyself');
        button.addEventListener('click', signInMyself);
        row.append(note, button);
        loading.card.appendChild(row);
    }

    // The user takes over: stop everything on this tab for a while and get
    // out of the way.
    function signInMyself() {
        resetProgress();
        stopAutomation();
        hideLoadingOverlay();
    }

    function onOverlayKey(event) {
        if (event.key !== 'Escape' || !loading) return;
        event.stopPropagation();
        if (loading.status === 'failed') {
            hideLoadingOverlay();
        } else {
            signInMyself();
        }
    }

    // A click went through: the next site is the one we wait on now, unless
    // the click only opened another view of this one.
    function markOverlayStepDone({ leavesSite = true } = {}) {
        if (!loading || loading.status !== 'loading') return;
        loading.clicked = true;
        const trail = loading.trail;
        if (trail && trail.serviceId && leavesSite) {
            trail.at = Math.min(getPageStep() + 1, trail.labels.length - 1);
            trail.activeStep = advanceProgress(trail.serviceId, trail.at);
            renderSteps();
        }
        startClock();
    }

    function refreshLoadingOverlay() {
        if (!loading || loading.status !== 'loading') return;
        loading.clicked = false;
        loading.trail = getLoginTrail(loading.serviceId);
        renderSteps();
        startClock();
    }

    // The sign-in panel: the mark, one line saying what is happening, and the
    // route as three steps. Past steps are filled, the current one fills
    // slowly and settles, never loops, and never moves back (see `progress`).
    // `serviceId` names the flow on pages that do not belong to a service
    // (MPASSid, the school login); on a service's own pages it is inferred.
    function showLoadingOverlay(message, { id = LOADING_OVERLAY_ID, zIndex = 2147483646, serviceId = null, previewStep, force = false } = {}) {
        if (!force && isAutomationPaused()) {
            return false;
        }
        try {
            const created = createShadowHost(id, { zIndex });
            if (!created) {
                return false;
            }
            loadOverlayFont();

            const { host, shadowRoot } = created;
            appendShadowStyles(shadowRoot, [
                overlayHostRule(zIndex),
                ...OVERLAY_BASE_RULES,
                '.card { gap: 16px; }',
                '.steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }',
                '.step { display: flex; min-width: 0; flex-direction: column; gap: 8px; }',
                '.bar { position: relative; height: 4px; overflow: hidden; border-radius: 2px; background: var(--o-track); }',
                '.bar::after { content: ""; position: absolute; inset: 0; border-radius: inherit; background: var(--o-fill); transform-origin: left center; transform: scaleX(0); }',
                '.done .bar::after { transform: none; transition: transform 200ms var(--o-ease); }',
                '.active .bar::after { animation: o-fill 4s cubic-bezier(0.1, 0.6, 0.2, 1) var(--o-delay, 120ms) forwards; }',
                '@keyframes o-fill { to { transform: scaleX(0.82); } }',
                '.dots { display: inline-flex; gap: 3px; margin-left: 5px; }',
                '.dots i { width: 4px; height: 4px; border-radius: 50%; background: currentColor; opacity: 0.25; animation: o-dot 1.2s ease-in-out infinite; }',
                '@keyframes o-dot { 0%, 60%, 100% { opacity: 0.25; } 30% { opacity: 1; } }',
                '.label { overflow: hidden; color: var(--o-muted); font-size: 12px; font-weight: 500; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap; }',
                '.active .label { color: var(--o-text); }',
                '.party { margin: 0; padding: 10px 12px; border-radius: 8px; background: #fdc0db; color: #1c1311; font-size: 13px; font-weight: 500; line-height: 1.4; animation: o-in 320ms var(--o-ease); }',
                '.party strong { display: block; font-size: 15px; font-weight: 700; }',
                '.slow { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; padding-top: 12px; border-top: 1px solid var(--o-line); }',
                '.text-button { margin: 0 -8px 0 0; padding: 6px 8px; border: 0; border-radius: 8px; background: transparent; color: var(--o-text); font-family: var(--o-font); font-size: 14px; font-weight: 600; line-height: 1.3; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }',
                '.text-button:hover { background: var(--o-hover); }',
                '.text-button:focus-visible, .link:focus-visible { outline: 2px solid var(--o-focus); outline-offset: 2px; }',
                // A failure leaves the page to the user: up out of the way of its form.
                '.overlay.quiet { align-items: flex-start; background: transparent; pointer-events: none; }',
                '.overlay.quiet .card { pointer-events: auto; animation: none; }',
                '.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }',
                '.link { color: var(--o-muted); font-size: 14px; font-weight: 500; text-decoration: underline; text-underline-offset: 3px; border-radius: 4px; }',
                '.link:hover { color: var(--o-text); }',
                '@media (prefers-reduced-motion: reduce) { .active .bar::after { animation: none; transform: scaleX(0.5); } .dots i { animation: none; opacity: 0.6; } }'
            ]);

            const overlay = document.createElement('div');
            overlay.className = 'overlay';
            const card = document.createElement('div');
            card.className = 'card';
            card.setAttribute('role', 'status');

            const head = document.createElement('div');
            head.className = 'head';
            const label = document.createElement('p');
            label.className = 'title';
            label.textContent = message;
            if (message) label.appendChild(createDots());
            head.append(createMarkSvg(28), label);
            card.appendChild(head);

            overlay.appendChild(card);
            shadowRoot.appendChild(overlay);
            document.documentElement.appendChild(host);

            clearClocks();
            loading = {
                host, overlay, card, head, label, serviceId,
                trail: getLoginTrail(serviceId, previewStep),
                status: 'loading',
                clicked: false
            };
            renderSteps();
            document.addEventListener('keydown', onOverlayKey, true);
            startClock();
            showWaitingNote();
            return true;
        } catch (e) {
            return false;
        }
    }

    // Few people open the popup, but everyone sees this panel: for a handful of
    // sign-ins after a milestone, or in December for Wrapped, it says that
    // something is waiting there.
    const NOTE_SIGN_INS = 5;

    async function waitingNote() {
        const extensionApi = globalThis.browser || globalThis.chrome;
        const { signIns, milestoneSeen, wrappedSeen } = await extensionApi.storage.local.get({ signIns: null, milestoneSeen: 0, wrappedSeen: 0 });
        const wrapped = services.wrappedYear(signIns?.log);
        if (wrapped && wrapped !== wrappedSeen) {
            // The milestone waits until Wrapped has been opened, as in the popup.
            const inDecember = Object.entries(signIns.log)
                .filter(([hour]) => hour.startsWith(`${wrapped}-12-`))
                .reduce((sum, [, counts]) => sum + services.SERVICE_IDS.reduce((n, id) => n + (Number(counts?.[id]) || 0), 0), 0);
            return inDecember < NOTE_SIGN_INS ? { key: 'commonWrapped', value: String(wrapped) } : null;
        }
        const count = Number(signIns?.count) || 0;
        const milestone = services.reachedMilestone(count);
        if (!milestone || milestone <= (Number(milestoneSeen) || 0) || count >= milestone + NOTE_SIGN_INS) return null;
        return { key: 'commonMilestone', value: milestone };
    }

    async function showWaitingNote() {
        const panel = loading;
        try {
            const waiting = await waitingNote();
            if (!waiting) return;
            overlayLang = await getLanguage();
            if (loading !== panel || panel.status !== 'loading') return;
            const note = document.createElement('p');
            note.className = 'party';
            const title = document.createElement('strong');
            title.textContent = tr(waiting.key).replace('{count}', waiting.value.toLocaleString(overlayLang === 'en' ? 'en' : 'fi'));
            note.append(title, tr('commonMilestoneHint'));
            panel.head.after(note);
        } catch (e) {
            // Only a nicety: the sign-in goes on without it.
        }
    }

    // Turn the panel into a plain message: what went wrong, in a line, and
    // that the user can sign in themselves. No veil, nothing blocked, and
    // Oikotie stays out of this tab for a few minutes. `kind`:
    //   'noResponse' - a site did not answer (slow or down)
    //   'notFound'   - the page loaded but the next control never appeared
    //   'manySchools' - several towns have a school with the saved name
    //   'schoolNotFound' - MPASSid does not list the saved name
    //   'loop'       - the login keeps coming back to the same page
    // Left out, it is worked out from what happened.
    function failLoadingOverlay(kind) {
        if (!loading || !document.getElementById(LOADING_OVERLAY_ID)) {
            if (kind !== 'loop') {
                return false;
            }
            // A loop is worth saying even when no panel was up.
            if (!showLoadingOverlay('', { force: true })) return false;
        }
        if (loading.status === 'failed') {
            return true;
        }
        if (!kind) {
            kind = loading.clicked || document.readyState !== 'complete' ? 'noResponse' : 'notFound';
        }
        const name = waitingOnName();
        clearClocks();
        loading.status = 'failed';
        resetProgress();
        stopAutomation();
        console.log(`Oikotie: Stopping (${kind}) while waiting on ${name}`);

        const titles = { noResponse: 'commonFailNoResponse', notFound: 'commonFailNotFound', manySchools: 'commonFailManySchools', schoolNotFound: 'commonFailSchoolNotFound', loop: 'commonFailLoop' };
        const bodies = { noResponse: 'commonFailNoResponseBody', notFound: 'commonFailNotFoundBody', manySchools: 'commonFailManySchoolsBody', schoolNotFound: 'commonFailSchoolNotFoundBody', loop: 'commonFailLoopBody' };

        loading.host.style.pointerEvents = 'none';
        loading.overlay.classList.add('quiet');
        loading.card.setAttribute('role', 'alert');
        loading.label.textContent = tr(titles[kind]).replace('{name}', name);
        loading.card.querySelectorAll('.steps, .slow, .party').forEach((node) => node.remove());

        const body = document.createElement('p');
        body.className = 'description';
        body.textContent = tr(bodies[kind]).replace('{name}', name);

        const actions = document.createElement('div');
        actions.className = 'actions';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'button';
        close.textContent = tr('commonClose');
        close.addEventListener('click', hideLoadingOverlay);
        const report = document.createElement('a');
        report.className = 'link';
        report.href = REPORT_URL;
        report.target = '_blank';
        report.rel = 'noopener noreferrer';
        report.textContent = tr('commonReportProblem');
        actions.append(close, report);
        if (kind === 'noResponse' || kind === 'manySchools') {
            report.remove();
        }

        loading.card.append(body, actions);
        return true;
    }

    function hideLoadingOverlay() {
        clearClocks();
        loading = null;
        document.removeEventListener('keydown', onOverlayKey, true);
        return removeElementWithFade(LOADING_OVERLAY_ID);
    }

    function hideSchoolRequiredOverlay() {
        removeElementWithFade(SCHOOL_REQUIRED_OVERLAY_ID);
    }

    function showSchoolRequiredOverlay(extensionApi, titleMessage, descriptionMessage, actionLabel) {
        try {
            const created = createShadowHost(SCHOOL_REQUIRED_OVERLAY_ID, { zIndex: 2147483647 });
            if (!created) {
                return false;
            }
            loadOverlayFont();

            const { host, shadowRoot } = created;
            appendShadowStyles(shadowRoot, [
                overlayHostRule(2147483647),
                ...OVERLAY_BASE_RULES,
                '.card { position: relative; gap: 6px; padding: 20px 20px 20px; }',
                '.head { padding-right: 32px; margin-bottom: 6px; }',
                '.close-button { position: absolute; top: 12px; right: 12px; display: flex; width: 36px; height: 36px; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: 10px; background: transparent; color: var(--o-muted); cursor: pointer; }',
                '.close-button:hover { background: var(--o-hover); color: var(--o-text); }',
                '.button { align-self: flex-start; margin-top: 14px; }'
            ]);

            const overlay = document.createElement('div');
            overlay.className = 'overlay';
            overlay.addEventListener('click', (event) => {
                if (event.target === overlay) hideSchoolRequiredOverlay();
            });
            const card = document.createElement('div');
            card.className = 'card';
            card.setAttribute('role', 'dialog');
            card.setAttribute('aria-modal', 'true');
            card.tabIndex = -1;

            const closeButton = document.createElement('button');
            closeButton.type = 'button';
            closeButton.className = 'close-button';
            closeButton.setAttribute('aria-label', 'Close');
            closeButton.appendChild(createIcon('close'));
            closeButton.addEventListener('click', hideSchoolRequiredOverlay);

            const head = document.createElement('div');
            head.className = 'head';
            const title = document.createElement('p');
            title.className = 'title';
            title.textContent = titleMessage;
            head.append(createMarkSvg(28), title);
            card.setAttribute('aria-label', titleMessage);

            const description = document.createElement('p');
            description.className = 'description';
            description.textContent = descriptionMessage;

            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'button';
            const buttonLabel = document.createElement('span');
            buttonLabel.textContent = actionLabel;
            button.append(buttonLabel, createIcon('arrow_forward', 18));
            button.addEventListener('click', () => {
                try {
                    extensionApi.runtime.sendMessage({ action: 'openSetupPage' }, () => {
                        if (extensionApi.runtime.lastError) {
                            console.error('Oikotie: Failed to open settings page', extensionApi.runtime.lastError);
                        }
                    });
                } catch (error) {
                    console.error('Oikotie: Failed to open settings page', error);
                }
            });

            const onKey = (event) => {
                if (event.key === 'Escape') {
                    document.removeEventListener('keydown', onKey, true);
                    hideSchoolRequiredOverlay();
                }
            };
            document.addEventListener('keydown', onKey, true);

            card.append(closeButton, head, description, button);
            overlay.appendChild(card);
            shadowRoot.appendChild(overlay);
            document.documentElement.appendChild(host);
            card.focus({ preventScroll: true });
            return true;
        } catch (error) {
            console.error('Oikotie: Failed to show school-required overlay', error);
            return false;
        }
    }

    // A pointer that keeps pressing, with rings spreading from its tip.
    function createClickSvg() {
        const svg = createSvg('svg', { class: 'click', width: 88, height: 88, viewBox: '0 0 88 88', 'aria-hidden': 'true' });
        for (const name of ['ring', 'ring late']) {
            svg.appendChild(createSvg('circle', { class: name, cx: 38, cy: 34, r: 30 }));
        }
        svg.appendChild(createSvg('path', {
            class: 'pointer',
            d: 'M38 34L38 70L46.6 61.4L51.7 75L57 72.9L51.7 59.7L62.9 59.7Z'
        }));
        return svg;
    }

    // On the school's login page Chrome holds back autofilled passwords until
    // the page is used. This asks for one click. It must not take that click
    // itself, so the whole layer lets pointer events through, and it doesn't
    // veil the page: the form is what the user is looking at. It sits where
    // the sign-in panel was, or at the bottom of a narrow window, where the
    // form fills the middle.
    function showContinueHint(titleMessage, detailMessage) {
        try {
            const created = createShadowHost(HINT_OVERLAY_ID, { zIndex: 2147483646, pointerEvents: 'none' });
            if (!created) {
                return false;
            }
            loadOverlayFont();

            const { host, shadowRoot } = created;
            appendShadowStyles(shadowRoot, [
                overlayHostRule(2147483646, 'none'),
                ...OVERLAY_BASE_RULES,
                '.overlay { background: transparent; }',
                '.card { align-items: center; gap: 4px; padding: 16px 24px 24px; text-align: center; }',
                '.click { display: block; margin-bottom: 4px; overflow: visible; }',
                '.pointer { fill: var(--o-text); stroke: var(--o-panel); stroke-width: 2; stroke-linejoin: round; transform-origin: 38px 34px; animation: o-press 1.8s var(--o-ease) infinite; }',
                '.ring { fill: none; stroke: var(--o-fill); stroke-width: 2.5; opacity: 0; transform-origin: 38px 34px; animation: o-ring 1.8s ease-out infinite; }',
                '.ring.late { stroke-width: 1.5; animation-name: o-ring-late; }',
                '@keyframes o-press { 0%, 28% { transform: none; } 42% { transform: scale(0.84); } 60%, 100% { transform: none; } }',
                '@keyframes o-ring { 0%, 40% { opacity: 0; transform: scale(0.15); } 44% { opacity: 0.9; } 88%, 100% { opacity: 0; transform: scale(1); } }',
                '@keyframes o-ring-late { 0%, 52% { opacity: 0; transform: scale(0.15); } 56% { opacity: 0.6; } 100% { opacity: 0; transform: scale(1); } }',
                '.title { font-size: 17px; }',
                '.description { text-wrap: balance; }',
                '@media (max-width: 600px) { .overlay { align-items: flex-end; } }',
                '@media (prefers-reduced-motion: reduce) { .pointer, .ring { animation: none; } .ring { opacity: 0.5; transform: scale(0.6); } .ring.late { opacity: 0; } }'
            ]);

            const overlay = document.createElement('div');
            overlay.className = 'overlay';
            const card = document.createElement('div');
            card.className = 'card';
            card.setAttribute('role', 'status');
            const title = document.createElement('p');
            title.className = 'title';
            title.textContent = titleMessage;
            const detail = document.createElement('p');
            detail.className = 'description';
            detail.textContent = detailMessage;
            card.append(createClickSvg(), title, detail);
            overlay.appendChild(card);
            shadowRoot.appendChild(overlay);
            document.documentElement.appendChild(host);
            return true;
        } catch (e) {
            return false;
        }
    }

    function runWhenReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback);
        } else {
            callback();
        }
    }

    globalThis.OikotieContentCommon = Object.freeze({
        OVERLAY_ID_PREFIX,
        MPASS_SCORE_RULES,
        overlayHostRule,
        OVERLAY_BASE_RULES,
        DEDICATED_PAGE_TIMEOUT_MS,
        AMBIGUOUS_PAGE_TIMEOUT_MS,
        LOADING_OVERLAY_ID,
        SCHOOL_REQUIRED_OVERLAY_ID,
        HINT_OVERLAY_ID,

        markLoginFlow,
        clearLoginFlow,
        countSignIn,
        getRecentLoginFlow,
        referrerIncludesServiceHost,
        serviceIdFromReferrer,
        detectFlowService,

        getSettings,
        isAutomationEnabled,

        normalizeText,
        isVisible,
        findClickableAncestor,
        isLikelyContainer,
        clickElement,
        findBestScoredControl,
        findTarget,
        waitForTargetAndClick,
        observeLocationChanges,
        runForEachRoute,

        removeElementWithFade,
        createShadowHost,
        appendShadowStyles,
        showLoadingOverlay,
        hideLoadingOverlay,
        failLoadingOverlay,
        markOverlayStepDone,
        isAutomationPaused,
        allowAutomatedClick,
        stopAutomation,
        hideSchoolRequiredOverlay,
        showSchoolRequiredOverlay,
        showContinueHint,
        loadOverlayFont,
        createMarkSvg,

        runWhenReady
    });
})();
