// Content script for municipality ADFS sign-in pages (sts.edu.<municipality>.fi)
// Clicks the Sign in button when credentials are already autofilled

(function () {
    'use strict';

    const browserApi = globalThis.browser || globalThis.chrome;
    const common = globalThis.OikotieContentCommon || {};
    const isVisible = common.isVisible;
    const showLoadingOverlay = common.showLoadingOverlay;
    const removeElementWithFade = common.removeElementWithFade;
    const HINT_OVERLAY_ID = common.HINT_OVERLAY_ID;
    const LOADING_OVERLAY_ID = common.LOADING_OVERLAY_ID;
    const isFirefoxLikeBrowser = /Firefox\//.test(navigator.userAgent || '');

    function showContinueHint(titleMessage, detailMessage) {
        if (typeof common.showContinueHint === 'function') {
            common.showContinueHint(titleMessage, detailMessage);
        }
    }

    async function isAutofillAutoContinueEnabled() {
        try {
            const result = await browserApi.storage.sync.get({ autoFillCredentialsEnabled: true });
            return result.autoFillCredentialsEnabled;
        } catch (error) {
            console.error('Oikotie: Error reading autofill setting on ADFS page', error);
            return true;
        }
    }

    function getAdfsElements() {
        const userField = document.querySelector('#userNameInput, input[name="UserName"], input[type="email"], input[type="text"]');
        const passField = document.querySelector('#passwordInput, input[name="Password"], input[type="password"]');
        const signInButton = document.querySelector('#submitButton');
        const form = (signInButton && signInButton.form) || (passField && passField.form) || document.querySelector('form');

        return { userField, passField, signInButton, form };
    }

    function schoolShowsError() {
        const error = document.querySelector('#errorText, #error, .error-message, [role="alert"]');
        return Boolean(error && isVisible(error) && (error.textContent || '').trim());
    }

    function getCredentialState() {
        const { userField, passField } = getAdfsElements();
        const userValue = (userField && userField.value || '').trim();
        const passValue = (passField && passField.value || '').trim();

        return {
            userLength: userValue.length,
            passLength: passValue.length,
            actuallyFilled: userValue.length > 0 && passValue.length > 0
        };
    }

    function credentialsActuallyFilled() {
        return getCredentialState().actuallyFilled;
    }

    function nudgeField(field) {
        if (!field) {
            return;
        }

        try {
            field.focus();
        } catch (e) {}

        try {
            field.blur();
        } catch (e) {}
    }

    // Once the user has clicked or pressed anything here, the focus is theirs:
    // moving it would swallow the password they are typing.
    let userIsHere = false;
    for (const type of ['pointerdown', 'keydown']) {
        document.addEventListener(type, (event) => { userIsHere ||= event.isTrusted; }, true);
    }

    function nudgeCredentialFields() {
        if (isFirefoxLikeBrowser || userIsHere) {
            return;
        }

        const focused = document.activeElement;
        const { userField, passField } = getAdfsElements();
        nudgeField(userField);
        nudgeField(passField);
        if (focused && focused !== document.body) {
            try { focused.focus(); } catch (e) {}
        }
    }

    function clickSignInButton() {
        const { userField, passField, signInButton, form } = getAdfsElements();
        if (!signInButton || !isVisible(signInButton) || signInButton.disabled) {
            return false;
        }

        // The school already said no (wrong password, locked account): pressing
        // Sign in again would only repeat it, and repeats can lock the account.
        if (schoolShowsError()) {
            return false;
        }
        // At most two automatic tries on this tab in a few minutes, for the same
        // reason: a password the school keeps rejecting must not be retried.
        if (!common.allowAutomatedClick({ limit: 2 })) {
            return false;
        }
        common.markOverlayStepDone();

        try {
            if (isFirefoxLikeBrowser) {
                if (typeof signInButton.click === 'function') {
                    signInButton.click();
                } else if (form && typeof form.requestSubmit === 'function') {
                    form.requestSubmit(signInButton);
                }
                console.log('Oikotie: Clicked ADFS Sign in button (Firefox-like)');
                return true;
            }

            nudgeField(userField);
            nudgeField(passField);
            signInButton.focus && signInButton.focus();
            signInButton.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
            signInButton.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));

            // Sent once only: a wrong password sent twice counts as two tries.
            let sent = false;
            const markSent = () => { sent = true; };
            window.addEventListener('submit', markSent, true);
            window.addEventListener('beforeunload', markSent);
            signInButton.click();

            if (form && typeof form.requestSubmit === 'function') {
                setTimeout(() => {
                    try {
                        if (!sent && !schoolShowsError() && window.location.pathname.startsWith('/adfs/ls/')) {
                            form.requestSubmit(signInButton);
                        }
                    } catch (e) {}
                }, 250);
            }

            console.log('Oikotie: Clicked ADFS Sign in button');
            return true;
        } catch (error) {
            console.error('Oikotie: Failed to click ADFS Sign in button', error);
            return false;
        }
    }

    function installFieldWatchers(onFilled) {
        const { userField, passField } = getAdfsElements();
        const fields = [userField, passField].filter(Boolean);

        for (const field of fields) {
            const handler = () => {
                if (credentialsActuallyFilled()) {
                    onFilled();
                }
            };
            field.addEventListener('input', handler, { passive: true });
            field.addEventListener('change', handler, { passive: true });
            field.addEventListener('blur', handler, { passive: true });
            field.addEventListener('focus', handler, { passive: true });
        }
    }

    async function runADFSAutomation() {
        const currentHost = window.location.hostname;
        let configuredDomain;
        try {
            const result = await browserApi.storage.sync.get({ adfsDomain: '' });
            configuredDomain = result.adfsDomain;
        } catch (e) {
            configuredDomain = '';
        }

        if (!configuredDomain) {
            console.log('Oikotie: No ADFS domain configured, skipping. Open extension options to set your login domain.');
            return;
        }

        if (currentHost !== configuredDomain) {
            return;
        }

        console.log('Oikotie: Running on', currentHost, 'ADFS page');

        // The school's ADFS page is a general-purpose sign-in page for the whole
        // municipality, so only automate it when the user got here through one
        // of the services we handle.
        const serviceId = await common.detectFlowService(browserApi);
        if (!serviceId) {
            console.log('Oikotie: ADFS page not part of a known service flow, skipping');
            return;
        }

        if (!(await common.isAutomationEnabled(browserApi, serviceId))) {
            console.log(`Oikotie: Auto-login disabled for ${serviceId}, skipping ADFS Sign in click`);
            return;
        }

        if (!(await isAutofillAutoContinueEnabled())) {
            console.log('Oikotie: Autofill auto-continue disabled, skipping ADFS auto-click');
            return;
        }

        if (schoolShowsError()) {
            console.log('Oikotie: The school login shows an error; leaving it to the user');
            return;
        }

        const uiLanguage = await getLanguage();
        if (isFirefoxLikeBrowser) {
            showLoadingOverlay(t(uiLanguage, 'commonLoggingInLabel'), { serviceId });
        } else {
            showContinueHint(
                t(uiLanguage, 'adfsContinueTitle'),
                t(uiLanguage, 'adfsContinueDescription')
            );
        }

        let finished = false;
        let attemptingContinue = false;

        const tryContinue = () => {
            if (finished || attemptingContinue) {
                return finished;
            }

            attemptingContinue = true;
            try {
                const state = getCredentialState();
                if (state.actuallyFilled && clickSignInButton()) {
                    finished = true;
                    removeElementWithFade(HINT_OVERLAY_ID);
                    // Back to the panel while the school answers.
                    showLoadingOverlay(t(uiLanguage, 'commonLoggingInLabel'), { serviceId });
                    return true;
                }
                return false;
            } finally {
                attemptingContinue = false;
            }
        };

        // Someone typing their password by hand isn't done at the first
        // letter: a half-typed password must never be sent. From the first
        // key in a field, signing in is theirs.
        const leaveToUser = (event) => {
            // AltGr counts as Ctrl on Windows; dead keys (~ ^ ´) come as "Dead".
            const altGr = event.getModifierState?.('AltGraph') || (event.ctrlKey && event.altKey);
            const typed = event.type === 'paste' || event.type === 'compositionstart'
                || event.isComposing || event.key === 'Dead'
                || event.key === 'Backspace' || event.key === 'Delete'
                || (event.key?.length === 1 && (altGr || !event.ctrlKey) && !event.metaKey);
            if (finished || !typed) return;
            finished = true;
            removeElementWithFade(HINT_OVERLAY_ID);
            common.hideLoadingOverlay();
            console.log('Oikotie: The user is typing; leaving Sign in to them');
        };
        const { userField, passField } = getAdfsElements();
        for (const field of [userField, passField].filter(Boolean)) {
            field.addEventListener('keydown', leaveToUser, true);
            field.addEventListener('paste', leaveToUser, true);
            field.addEventListener('compositionstart', leaveToUser, true);
        }

        browserApi.storage.onChanged?.addListener((changes, area) => {
            if (area !== 'sync' || changes.autoFillCredentialsEnabled?.newValue !== false || finished) return;
            finished = true;
            removeElementWithFade(HINT_OVERLAY_ID);
            common.hideLoadingOverlay();
        });

        installFieldWatchers(() => {
            tryContinue();
        });

        if (tryContinue()) {
            return;
        }

        if (!isFirefoxLikeBrowser) {
            // Chrome can show autofill styling before values are committed to the page.
            // Nudge focus/blur and then wait for actual input values only.
            nudgeCredentialFields();
        }

        await new Promise((resolve) => setTimeout(resolve, isFirefoxLikeBrowser ? 300 : 1500));

        if (tryContinue()) {
            return;
        }

        let attempts = 0;
        const maxAttempts = isFirefoxLikeBrowser ? 24 : null;
        const interval = setInterval(() => {
            attempts += 1;
            if (!isFirefoxLikeBrowser && attempts % 5 === 0) {
                nudgeCredentialFields();
            }

            if (tryContinue()) {
                clearInterval(interval);
                return;
            }

            if (maxAttempts && attempts >= maxAttempts) {
                clearInterval(interval);
                common.hideLoadingOverlay();
                const state = getCredentialState();
                console.log('Oikotie: ADFS fields never became real input values in time; not clicking Sign in', {
                    userFilled: state.userLength > 0,
                    passFilled: state.passLength > 0,
                    browser: isFirefoxLikeBrowser ? 'firefox-like' : 'chromium-like'
                });
            }
        }, isFirefoxLikeBrowser ? 250 : 400);
    }

    common.runWhenReady(runADFSAutomation);
})();
