// Content script for mpass-proxy.csc.fi (the shared MPASSid school picker).
//
// Every supported service funnels into this page, so nothing here is
// service-specific - it selects the school the user configured and continues.
// The only service-aware part is the guard at the top: this page is reachable
// from plenty of sites we do not handle, so we automate it only when we can
// tell the user arrived from one of ours.

(function () {
    'use strict';

    const extensionApi = globalThis.browser || globalThis.chrome;
    const common = globalThis.OikotieContentCommon || {};

    // The school list is fetched over the network as you type. On a slow link
    // that request can take far longer than it feels like it should, so the
    // budget here is generous for the same reason the MPASSid button's is: a
    // short fixed budget is exactly what made this fail on throttled
    // connections, giving up seconds before the results arrived.
    const SCHOOL_SEARCH_TIMEOUT_MS = 45000;
    const SCHOOL_POLL_INTERVAL_MS = 400;
    const SEARCH_RETRY_INTERVAL_MS = 2500;

    // "Continue" is not necessarily clickable the instant a school is picked.
    const CONTINUE_POLL_INTERVAL_MS = 250;
    const CONTINUE_TIMEOUT_MS = 15000;

    console.log('Oikotie: Running on mpass-proxy.csc.fi');

    // The service this page's sign-in belongs to, once known.
    let serviceIdInUse = null;

    // Choose a school and move on. Waiting for Continue to actually be there
    // and enabled beats a fixed delay: the old 300 ms guess was fine locally
    // and too short as soon as the connection was not.
    function selectSchoolAndContinue(schoolItem) {
        if (!common.allowAutomatedClick()) {
            return;
        }
        try {
            schoolItem.click();
        } catch (error) {
            console.error('Oikotie: Failed to click school item', error);
            return;
        }

        const started = Date.now();
        const timer = setInterval(() => {
            const continueButton = document.querySelector('#continueButton');
            if (continueButton && !continueButton.disabled && common.isVisible(continueButton)) {
                clearInterval(timer);
                if (common.isAutomationPaused()) {
                    return;
                }
                try {
                    common.countSignIn(serviceIdInUse);
                    continueButton.click();
                    common.markOverlayStepDone();
                    console.log('Oikotie: Clicked continue after selecting school');
                } catch (error) {
                    console.error('Oikotie: Failed to click continue', error);
                }
                return;
            }

            if (Date.now() - started > CONTINUE_TIMEOUT_MS) {
                clearInterval(timer);
                console.log('Oikotie: Continue button never became clickable');
                common.failLoadingOverlay('notFound');
            }
        }, CONTINUE_POLL_INTERVAL_MS);
    }

    // The picker writes each school as "Name (Town)". The configured school is
    // either that whole label (for names several towns share) or just the name.
    // Only an exact name counts: "contains" sent Salon lukio's students to
    // Oulunsalon lukio, whose name has theirs inside it. A school that isn't
    // found is left for the user to pick, which beats another town's login page.
    // Returns 0 for no match, higher for a better one. Two schools' names differ
    // only by a double space, so exact spacing beats collapsed.
    function schoolMatchRank(text, schoolName) {
        const exactSpacing = (text || '').trim().startsWith((schoolName || '').trim()) ? 0.5 : 0;
        const label = (text || '').replace(/\s+/g, ' ').trim();
        const wanted = (schoolName || '').replace(/\s+/g, ' ').trim();
        if (!wanted || label.slice(0, wanted.length).toLowerCase() !== wanted.toLowerCase()) {
            return 0;
        }
        // Two schools' names differ only by a capital letter.
        const sameCase = label.startsWith(wanted) ? 1 : 0;
        const rest = label.slice(wanted.length);
        if (!rest) {
            return 3 + sameCase + exactSpacing;
        }
        return isOneBracketedPart(rest) ? 1 + sameCase + exactSpacing : 0;
    }

    // " (Salo)" and " (Riihimäen kaupunki (perusaste))", but not
    // " (1.-6.) (Kaustinen)", where the first part belongs to the name.
    function isOneBracketedPart(text) {
        if (!text.startsWith(' (') || !text.endsWith(')')) {
            return false;
        }
        let depth = 0;
        for (let i = 1; i < text.length; i++) {
            if (text[i] === '(') depth++;
            if (text[i] === ')') depth--;
            if (depth === 0) return i === text.length - 1;
        }
        return false;
    }

    // The configured school among the search results. `ambiguous` means several
    // towns have a school with exactly this name, so picking one would be a guess.
    function findSchool(schoolName) {
        let best = [];
        let bestRank = 0;
        document.querySelectorAll('[id^="item-"], .listItem, .schoolItem, li, div[role="option"]').forEach((item) => {
            if (item.closest('#selectedList')) return;
            const rank = schoolMatchRank(item.textContent, schoolName);
            if (!rank || rank < bestRank) return;
            if (rank > bestRank) {
                best = [];
                bestRank = rank;
            }
            // An element inside one already found is the same school.
            if (!best.some((found) => found.contains(item))) best.push(item);
        });
        return { item: best.length === 1 ? best[0] : null, ambiguous: best.length > 1 };
    }

    // The schools picked earlier in this browser, shown above the search.
    // Their town is written differently here ("Espoon kaupunki"), so a
    // configured "Name (Town)" is searched for instead.
    const LAST_SELECTED = '#selectedList > div > div.listItem > div';

    function findLastSelected(schoolName) {
        let best = null;
        let bestRank = 0;
        for (const entry of document.querySelectorAll(LAST_SELECTED)) {
            const title = entry.querySelector('.selectedTitle') || entry;
            const rank = schoolMatchRank(title.textContent, schoolName);
            if (rank > bestRank) {
                best = entry;
                bestRank = rank;
            }
        }
        // Another capital or spacing may be another school: search instead.
        return bestRank % 1 === 0.5 ? best : null;
    }

    // Helper: observe for a selector to appear in the DOM and resolve with the element (or null on timeout)
    function observeSelector(selector, timeout = 10000) {
        return new Promise((resolve) => {
            const existing = document.querySelector(selector);
            if (existing) {
                return resolve(existing);
            }

            const observer = new MutationObserver(() => {
                const el = document.querySelector(selector);
                if (el) {
                    observer.disconnect();
                    resolve(el);
                }
            });

            observer.observe(document.documentElement || document.body, {
                childList: true,
                subtree: true
            });

            setTimeout(() => {
                try { observer.disconnect(); } catch (e) {}
                resolve(null);
            }, timeout);
        });
    }

    // Type the school name the way a person would, so the page's own search
    // handler fires. Repeating this is the whole point of extracting it: see
    // the retry loop below.
    function simulateSearchTyping(searchInput, searchTerm) {
        try {
            searchInput.focus();
            searchInput.click();
            searchInput.value = '';

            for (let i = 0; i < searchTerm.length; i++) {
                searchInput.value = searchTerm.substring(0, i + 1);
                searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: searchTerm[i], bubbles: true }));
                searchInput.dispatchEvent(new KeyboardEvent('keypress', { key: searchTerm[i], bubbles: true }));
                searchInput.dispatchEvent(new Event('input', { bubbles: true }));
                searchInput.dispatchEvent(new KeyboardEvent('keyup', { key: searchTerm[i], bubbles: true }));
            }

            searchInput.dispatchEvent(new Event('change', { bubbles: true }));
            searchInput.dispatchEvent(new Event('blur', { bubbles: true }));
            return true;
        } catch (e) {
            console.warn('Oikotie: Error during search input simulation', e);
            return false;
        }
    }

    // State detection & handlers – uses configured school from storage
    async function handleMPassProxyStates() {
        const { schoolName } = await common.getSettings(extensionApi);
        const searchTerm = (schoolName || '').trim().toLowerCase();
        if (!searchTerm) {
            console.log('Oikotie: No school configured, skipping school selection');
            return 'no_school_configured';
        }

        // State 1: Check if there's a "last selected" school
        const lastSelectedSchool = findLastSelected(schoolName);
        if (lastSelectedSchool) {
            console.log('Oikotie: Found last selected school matching config, clicking it');
            if (!common.allowAutomatedClick()) {
                return 'stopped';
            }
            common.countSignIn(serviceIdInUse);
            lastSelectedSchool.click();
            common.markOverlayStepDone();
            return 'clicked_last_selected';
        }

        // State 2: Check if we need to search for and select the configured school
        const searchInput = document.querySelector('#searchschoolterm');
        if (searchInput) {
            const currentValue = (searchInput.value || '').trim().toLowerCase();
            const minMatch = searchTerm.substring(0, Math.min(4, searchTerm.length));

            if (!currentValue || !currentValue.includes(minMatch)) {
                console.log('Oikotie: Filling search input with', searchTerm);
                simulateSearchTyping(searchInput, searchTerm);
                return 'searching_school';
            }

            const { item: schoolItem, ambiguous } = findSchool(schoolName);
            if (ambiguous) {
                common.failLoadingOverlay('manySchools');
                return 'stopped';
            }
            const continueButton = document.querySelector('#continueButton');

            if (schoolItem && continueButton) {
                console.log('Oikotie: Found school and continue button');
                selectSchoolAndContinue(schoolItem);
                return 'clicked_search_result';
            }
        }

        // State 3: Check if page is automatically redirecting
        const scriptTags = document.querySelectorAll('script');
        for (let script of scriptTags) {
            if (script.textContent &&
                (script.textContent.includes('location.href') ||
                 script.textContent.includes('window.location') ||
                 script.textContent.includes('redirect'))) {
                console.log('Oikotie: Detected automatic redirect script, waiting...');
                return 'auto_redirecting';
            }
        }

        const metaRefresh = document.querySelector('meta[http-equiv="refresh"]');
        if (metaRefresh) {
            console.log('Oikotie: Detected meta refresh, waiting for automatic redirect...');
            return 'auto_redirecting';
        }

        return 'unknown_state';
    }

    async function waitAndTryClick() {
        // Which of our services sent the user here? Null means we have no
        // evidence this MPASSid page belongs to a flow we started.
        const serviceId = await common.detectFlowService(extensionApi);

        if (!serviceId) {
            console.log('Oikotie: MPASSid page not part of a known service flow, skipping');
            return;
        }

        if (!await common.isAutomationEnabled(extensionApi, serviceId)) {
            console.log(`Oikotie: Auto-login disabled for ${serviceId}, skipping automation`);
            return;
        }

        console.log(`Oikotie: Handling MPASSid picker for ${serviceId}`);
        serviceIdInUse = serviceId;

        const uiLanguage = await getLanguage();
        const { schoolName } = await common.getSettings(extensionApi);
        const searchTerm = (schoolName || '').trim().toLowerCase();
        if (!searchTerm) {
            console.log('Oikotie: No school configured, waiting for user to choose one in settings');
            common.hideLoadingOverlay();
            common.showSchoolRequiredOverlay(
                extensionApi,
                t(uiLanguage, 'mpassSchoolRequiredTitle'),
                t(uiLanguage, 'mpassSchoolRequiredDescription'),
                t(uiLanguage, 'mpassSchoolRequiredAction')
            );
            return;
        }

        console.log('Oikotie: Auto-login is enabled, proceeding...');
        common.showLoadingOverlay(t(uiLanguage, 'commonLoggingInLabel'), { serviceId });

        // First: try immediate presence of last-selected school (only if it matches configured school)
        const lastNow = findLastSelected(schoolName);
        if (lastNow) {
            console.log('Oikotie: Found last selected school matching config, clicking it');
            if (!common.allowAutomatedClick()) return;
            common.countSignIn(serviceId);
            try { lastNow.click(); common.markOverlayStepDone(); } catch (e) { console.error('Error clicking last selected', e); }
            return;
        }

        // Wait briefly for the last-selected school to appear. If it matches config, click and stop.
        await observeSelector(LAST_SELECTED, 2000);
        const observedLast = findLastSelected(schoolName);
        if (observedLast) {
            console.log('Oikotie: Observed last selected school matching config, clicking');
            if (!common.allowAutomatedClick()) return;
            common.countSignIn(serviceId);
            try { observedLast.click(); common.markOverlayStepDone(); } catch (e) { console.error('Error clicking observed element', e); }
            return;
        }

        // If last-selected did not appear within the timeout, proceed to search/other handling
        const result = await handleMPassProxyStates();

        if (result === 'no_school_configured') {
            console.log('Oikotie: Configure your school in extension options');
            common.hideLoadingOverlay();
            common.showSchoolRequiredOverlay(
                extensionApi,
                t(uiLanguage, 'mpassSchoolRequiredTitle'),
                t(uiLanguage, 'mpassSchoolRequiredDescription'),
                t(uiLanguage, 'mpassSchoolRequiredAction')
            );
            return;
        }

        if (result === 'clicked_last_selected' || result === 'clicked_search_result') {
            console.log('Oikotie: Successfully handled mpass-proxy state:', result);
            return;
        }

        if (result === 'auto_redirecting') {
            console.log('Oikotie: Page is auto-redirecting, waiting...');
            return;
        }

        if (result === 'searching_school') {
            console.log('Oikotie: Initiated school search, waiting for completion...');

            await new Promise(r => setTimeout(r, 800));

            const schoolItem = findSchool(schoolName).item;
            if (schoolItem) {
                console.log('Oikotie: School found, clicking it');
                selectSchoolAndContinue(schoolItem);
                return;
            }

            console.log('Oikotie: School not found immediately, observing...');

            // Polling for results is not enough on a slow connection. The page
            // fetches its school list asynchronously, and if we finish typing
            // before that arrives, its search runs against an empty dataset and
            // finds nothing. The input then already holds the school name, so
            // nothing ever fires the search again and the page sits there
            // forever with a query that has already failed. Re-typing
            // periodically makes it search again once the data is really there.
            const start = Date.now();
            let lastRetry = Date.now();
            let ambiguousPolls = 0;
            const checkInterval = setInterval(() => {
                if (common.isAutomationPaused()) {
                    clearInterval(checkInterval);
                    return;
                }
                // Schools picked earlier show up only once the list has loaded.
                const remembered = findLastSelected(schoolName);
                if (remembered) {
                    clearInterval(checkInterval);
                    if (!common.allowAutomatedClick()) return;
                    common.countSignIn(serviceIdInUse);
                    remembered.click();
                    common.markOverlayStepDone();
                    return;
                }
                const { item: el, ambiguous } = findSchool(schoolName);
                // Seen twice in a row, so the results have settled.
                ambiguousPolls = ambiguous ? ambiguousPolls + 1 : 0;
                if (ambiguousPolls >= 2) {
                    clearInterval(checkInterval);
                    console.log('Oikotie: Several towns have a school with this name, leaving the choice to the user');
                    common.failLoadingOverlay('manySchools');
                    return;
                }
                if (el) {
                    clearInterval(checkInterval);
                    console.log('Oikotie: Found school item, clicking it');
                    selectSchoolAndContinue(el);
                    return;
                }

                if (Date.now() - lastRetry >= SEARCH_RETRY_INTERVAL_MS) {
                    lastRetry = Date.now();
                    const input = document.querySelector('#searchschoolterm');
                    if (input) {
                        console.log('Oikotie: No results yet, re-running the school search');
                        simulateSearchTyping(input, searchTerm);
                    }
                }

                if (Date.now() - start > SCHOOL_SEARCH_TIMEOUT_MS) {
                    clearInterval(checkInterval);
                    console.log('Oikotie: School item not found after', SCHOOL_SEARCH_TIMEOUT_MS, 'ms');
                    common.failLoadingOverlay('schoolNotFound');
                }
            }, SCHOOL_POLL_INTERVAL_MS);

            return;
        }

        // Retry logic for unknown state
        if (result === 'unknown_state') {
            const started = Date.now();
            const interval = setInterval(async () => {
                const retryResult = await handleMPassProxyStates();
                if (retryResult !== 'unknown_state' || common.isAutomationPaused()) {
                    clearInterval(interval);
                    console.log('Oikotie: Successfully handled state on retry:', retryResult);
                    return;
                }
                if (Date.now() - started > SCHOOL_SEARCH_TIMEOUT_MS) {
                    clearInterval(interval);
                    console.log('Oikotie: Could not handle mpass-proxy state in time');
                    common.failLoadingOverlay();
                }
            }, 1500);
        }
    }

    common.runWhenReady(waitAndTryClick);
})();
