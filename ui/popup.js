// Popup: is Oikotie on, for which school, and which services.
// Uses extensionApi, t() and applyTranslations() from i18n.js and the registry
// from scripts/services.js.

document.addEventListener('DOMContentLoaded', async () => {
    const services = globalThis.OikotieServices || {};
    const serviceIds = services.SERVICE_IDS || [];
    const serviceInputs = new Map();

    const el = (id) => document.getElementById(id);
    const setupState = el('setupState');
    const readyState = el('readyState');
    const toggle = el('autoLoginToggle');
    const autofillToggle = el('autoFillToggle');
    const statusTitle = el('statusTitle');
    const schoolDisplay = el('schoolDisplay');
    const schoolNote = el('schoolNote');
    const serviceList = el('serviceToggles');

    const lang = await getLanguage();
    applyTranslations(lang);
    renderServiceRows();

    const settings = await loadSettings();
    if (typeof settings.schoolName !== 'string') settings.schoolName = '';
    const hasSchool = Boolean((settings.schoolName || '').trim());
    setupState.hidden = hasSchool;

    // Without site access nothing works, so "Oikotie on päällä" would be a lie.
    let missingSites = [];
    async function renderAccess() {
        missingSites = hasSchool ? await siteAccess.missing(settings.adfsDomain) : [];
        el('accessState').hidden = !missingSites.length;
        readyState.hidden = !hasSchool || missingSites.length > 0;
    }
    await renderAccess();
    siteAccess.onChange(renderAccess);
    el('allowAccess').addEventListener('click', async () => {
        await siteAccess.request(missingSites);
        await renderAccess();
    });

    toggle.checked = settings.autoLoginEnabled;
    autofillToggle.checked = settings.autoFillCredentialsEnabled;
    for (const [id, input] of serviceInputs) {
        // Absent means enabled: a service added in a later version must not
        // read as switched off for existing users.
        input.checked = settings.servicesEnabled?.[id] !== false;
    }
    schoolDisplay.textContent = settings.schoolName || '';
    schoolDisplay.title = settings.schoolName || '';
    // Older installs saved no schoolSupported flag; a saved login address is
    // what full support means.
    const supported = settings.schoolSupported ?? Boolean(settings.adfsDomain);
    // Oikotie never reaches the last Sign in button at other schools, so the
    // switch for it would do nothing there.
    el('autofillGroup').hidden = !supported;
    schoolNote.textContent = hasSchool && !supported ? t(lang, 'popupUnsupportedNote') : '';
    renderStatus();
    setUpInfo(el('autofillInfo'));
    renderTally();

    toggle.addEventListener('change', () => save({ autoLoginEnabled: toggle.checked }, toggle, renderStatus));
    autofillToggle.addEventListener('change', () => save({ autoFillCredentialsEnabled: autofillToggle.checked }, autofillToggle));
    el('openSettings').addEventListener('click', openSettings);
    el('chooseSchool').addEventListener('click', openSettings);

    // Enter flips a focused switch too, as it does on most platforms' toggles.
    document.addEventListener('keydown', (event) => {
        const target = event.target;
        if (event.key === 'Enter' && target instanceof HTMLInputElement && target.type === 'checkbox') {
            event.preventDefault();
            target.click();
        }
    });

    function renderStatus() {
        statusTitle.textContent = t(lang, toggle.checked ? 'popupStatusOn' : 'popupStatusOff');
        for (const input of serviceInputs.values()) {
            input.disabled = !toggle.checked;
        }
        autofillToggle.disabled = !toggle.checked;
        el('autofillGroup').classList.toggle('is-off', !toggle.checked);
        serviceList.classList.toggle('is-off', !toggle.checked);
    }

    // Time saved so far. The 10 seconds are the
    // site's estimate of clicking through one sign-in by hand.
    async function renderTally() {
        let count = 0;
        try {
            const { signIns } = await extensionApi.storage.local.get({ signIns: null });
            count = Math.max(0, Math.floor(Number(signIns?.count)) || 0);
        } catch (error) {
            console.error('Oikotie: could not load the sign-in count', error);
        }
        const waiting = await renderWrapped();
        el('tally').hidden = !count;
        if (!count) return;

        const minutes = Math.floor(count * 10 / 60);
        const hours = Math.floor(minutes / 60);
        const time = !minutes ? `${count * 10} s`
            : !hours ? `${minutes} min`
            : [`${hours} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ');
        el('tallyTime').textContent = t(lang, 'popupTallyTime').replace('{time}', time);
        el('tallyNote').textContent = t(lang, count === 1 ? 'popupTallyOne' : 'popupTallyMany')
            .replace('{count}', formatCount(count));
        // One thing at a time: the milestone waits until Wrapped has been opened.
        if (!waiting) celebrate(count);
    }

    // True while this year's Wrapped has not been opened yet.
    async function renderWrapped() {
        const box = el('wrapped');
        try {
            const { signIns, wrappedSeen } = await extensionApi.storage.local.get({ signIns: null, wrappedSeen: 0 });
            const year = services.wrappedYear(signIns?.log);
            const seen = year === wrappedSeen;
            box.hidden = !year;
            if (!year) return false;
            box.classList.toggle('is-small', seen);
            el('wrappedTitle').textContent = seen ? `Wrapped ${year}` : t(lang, 'popupWrappedTitle').replace('{year}', year);
            if (seen) box.setAttribute('aria-label', t(lang, 'popupWrappedAgain').replace('{year}', year));
            else box.removeAttribute('aria-label');
            return !seen;
        } catch (error) {
            console.error('Oikotie: could not check for Wrapped', error);
            return false;
        }
    }

    el('wrapped').addEventListener('click', async () => {
        await extensionApi.tabs.create({ url: extensionApi.runtime.getURL('ui/wrapped/index.html') });
        window.close();
    });

    function formatCount(count) {
        return count.toLocaleString(lang === 'en' ? 'en' : 'fi');
    }

    // Each milestone once. It counts as seen only after it has been up for a
    // moment, so a popup closed at once shows it again next time.
    async function celebrate(count) {
        const total = services.reachedMilestone(count);
        if (!total || el('readyState').hidden) return;
        try {
            const { milestoneSeen } = await extensionApi.storage.local.get({ milestoneSeen: 0 });
            if (milestoneSeen >= total) return;
        } catch (error) {
            return;
        }
        await document.fonts.load('80px "Dela Gothic One"').catch(() => {});
        setTimeout(() => {
            OikotieMilestone.play({
                total,
                count: formatCount,
                title: t(lang, 'popupMilestoneTitle'),
                note: el('tallyTime').textContent,
                hint: t(lang, 'popupMilestoneHint'),
                origin: el('tally')
            });
        }, 250);
        setTimeout(() => {
            extensionApi.storage.local.set({ milestoneSeen: total }).catch(() => {});
        }, 1500);
    }

    // The explanation shows while the pointer or keyboard focus is on the
    // button. A click or tap keeps it open until the next one, or Esc.
    function setUpInfo(info) {
        const button = info.querySelector('button');
        let pinned = false;
        const show = (open) => info.classList.toggle('is-open', open);
        const close = () => {
            pinned = false;
            show(false);
        };
        info.addEventListener('pointerenter', (event) => {
            if (event.pointerType === 'mouse') show(true);
        });
        info.addEventListener('pointerleave', () => {
            if (!pinned && !button.matches(':focus-visible')) show(false);
        });
        button.addEventListener('focus', () => {
            if (button.matches(':focus-visible')) show(true);
        });
        button.addEventListener('blur', close);
        button.addEventListener('click', () => {
            pinned = !pinned;
            show(pinned);
        });
        document.addEventListener('pointerdown', (event) => {
            if (!info.contains(event.target)) close();
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && info.classList.contains('is-open')) {
                event.preventDefault();
                close();
            }
        });
    }

    // One row per service, built from the registry so adding a service to
    // scripts/services.js is all it takes to get a switch here.
    function renderServiceRows() {
        for (const id of serviceIds) {
            const service = services.SERVICES[id];
            const row = document.createElement('label');
            row.className = 'row';

            const text = document.createElement('span');
            text.className = 'row-text';
            const name = document.createElement('span');
            name.className = 'row-name';
            name.textContent = service.name;
            text.append(name);

            const sw = document.createElement('span');
            sw.className = 'switch';
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.setAttribute('role', 'switch');
            input.id = `serviceToggle-${id}`;
            input.addEventListener('change', () => saveService(id, input));
            const track = document.createElement('span');
            track.className = 'switch-track';
            sw.append(input, track);

            row.append(text, sw);
            serviceList.appendChild(row);
            serviceInputs.set(id, input);
        }
    }

    async function loadSettings() {
        const defaults = {
            autoLoginEnabled: true,
            autoFillCredentialsEnabled: true,
            schoolName: '',
            adfsDomain: '',
            schoolSupported: undefined,
            servicesEnabled: services.DEFAULT_SERVICES_ENABLED || {}
        };
        try {
            return Object.assign({}, defaults, await extensionApi.storage.sync.get(defaults));
        } catch (error) {
            console.error('Oikotie: could not load settings', error);
            return defaults;
        }
    }

    // A switch that fails to save flips back, so it never shows a state that
    // isn't stored.
    async function save(values, input, after) {
        try {
            await extensionApi.storage.sync.set(values);
        } catch (error) {
            console.error('Oikotie: could not save setting', error);
            input.checked = !input.checked;
        }
        after?.();
    }

    // One save at a time: they all change the same stored object, and two at
    // once would undo each other.
    let lastServiceSave = Promise.resolve();
    function saveService(id, input) {
        lastServiceSave = lastServiceSave.then(() => storeService(id, input));
    }

    async function storeService(id, input) {
        try {
            const { servicesEnabled } = await extensionApi.storage.sync.get({
                servicesEnabled: services.DEFAULT_SERVICES_ENABLED || {}
            });
            await extensionApi.storage.sync.set({
                servicesEnabled: Object.assign({}, servicesEnabled, { [id]: input.checked })
            });
        } catch (error) {
            console.error('Oikotie: could not save service setting', error);
            input.checked = !input.checked;
        }
    }

    async function openSettings() {
        try {
            if (extensionApi.runtime?.openOptionsPage) {
                await extensionApi.runtime.openOptionsPage();
            } else {
                await new Promise((resolve, reject) => {
                    extensionApi.runtime.sendMessage({ action: 'openSetupPage' }, (response) => {
                        if (extensionApi.runtime.lastError) return reject(extensionApi.runtime.lastError);
                        if (response?.opened === false) return reject(new Error(response.error || 'Settings did not open'));
                        resolve(response);
                    });
                });
            }
            window.close();
        } catch (error) {
            console.error('Oikotie: could not open settings', error);
        }
    }
});
