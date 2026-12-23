// Setup page – user enters their municipality's ADFS domain and selects school
// Uses extensionApi from i18n.js (loaded first)

// Saving turns the button into its own confirmation, with a line beside it
// saying the tab can be closed. Both stay until something is changed.
function showSaved(button, message) {
    button.classList.add('is-saved');
    const label = button.querySelector('.save-label');
    if (label) label.textContent = message;
}

function resetSaved(button, message) {
    button.classList.remove('is-saved');
    const label = button.querySelector('.save-label');
    if (label) label.textContent = message;
}

// The language, Nova role and Studeo level pickers are radio groups.
function getRadioValue(name, fallback) {
    const checked = document.querySelector(`input[name="${name}"]:checked`);
    return checked ? checked.value : fallback;
}

function setRadioValue(name, value) {
    const input = document.querySelector(`input[name="${name}"][value="${value}"]`)
        || document.querySelector(`input[name="${name}"]`);
    if (input) {
        input.checked = true;
    }
}

function normalizeDomain(value) {
    const s = (value || '').trim().toLowerCase();
    return s.replace(/^https?:\/\//, '').replace(/\/.*$/, '').split('/')[0];
}

function getAdfsPattern(domain) {
    return `https://${domain}/adfs/ls/*`;
}

function normalizeSchoolSearchValue(value) {
    return (value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

const schoolSupportRequestUrl = 'https://forms.gle/yqLxByjw8DdKbaWe9';

const preconfiguredSchoolDomainGroups = Array.isArray(globalThis.KAMPUS_PRECONFIGURED_SCHOOL_DOMAIN_GROUPS)
    ? globalThis.KAMPUS_PRECONFIGURED_SCHOOL_DOMAIN_GROUPS
    : [];
const preconfiguredMpassTitleDomains =
    globalThis.KAMPUS_PRECONFIGURED_MPASS_TITLE_DOMAINS &&
    typeof globalThis.KAMPUS_PRECONFIGURED_MPASS_TITLE_DOMAINS === 'object' &&
    !Array.isArray(globalThis.KAMPUS_PRECONFIGURED_MPASS_TITLE_DOMAINS)
        ? globalThis.KAMPUS_PRECONFIGURED_MPASS_TITLE_DOMAINS
        : {};

function assignPreconfiguredSchoolDomain(domainBySchool, schoolName, domain, sourceLabel) {
    const normalizedSchoolName = typeof schoolName === 'string' ? schoolName.trim() : '';
    if (!normalizedSchoolName || !domain) {
        return;
    }

    const existingDomain = domainBySchool[normalizedSchoolName];
    if (existingDomain && existingDomain !== domain) {
        console.warn(
            `Oikotie: School "${normalizedSchoolName}" is assigned to multiple preconfigured domains (${existingDomain}, ${domain}) in ${sourceLabel}. Using the latest value.`
        );
    }

    domainBySchool[normalizedSchoolName] = domain;
}

function buildExplicitPreconfiguredSchoolDomains(groups, domainBySchool = Object.create(null)) {
    groups.forEach((group, groupIndex) => {
        const domain = normalizeDomain(group?.domain || '');
        const schools = Array.isArray(group?.schools) ? group.schools : [];

        if (!domain || schools.length === 0) {
            return;
        }

        schools.forEach((schoolName) => {
            assignPreconfiguredSchoolDomain(
                domainBySchool,
                schoolName,
                domain,
                `manual group #${groupIndex + 1}`
            );
        });
    });

    return domainBySchool;
}

function getMpassSchoolNames(group) {
    const schools = Array.isArray(group?.schools) ? group.schools : [];
    const schoolNames = schools
        .map((school) => {
            if (typeof school === 'string') {
                return school.trim();
            }
            return typeof school?.school === 'string' ? school.school.trim() : '';
        })
        .filter(Boolean);

    if (schoolNames.length === 0 && typeof group?.name === 'string') {
        const groupName = group.name.trim();
        if (groupName) {
            schoolNames.push(groupName);
        }
    }

    return schoolNames;
}

async function loadMpassGroups() {
    const response = await fetch(extensionApi.runtime.getURL('mpassid_response.json'));
    if (!response.ok) {
        throw new Error('Failed to load bundled MPASSid response');
    }

    const data = await response.json();
    if (!Array.isArray(data?.lista)) {
        throw new Error('Bundled MPASSid response does not contain a group list');
    }

    return data.lista;
}

function buildMpassTitlePreconfiguredSchoolDomains(
    groups,
    domainsByTitle,
    domainBySchool = Object.create(null)
) {
    groups.forEach((group) => {
        const title = typeof group?.title === 'string' ? group.title.trim() : '';
        const domain = normalizeDomain(domainsByTitle[title] || '');

        if (!title || !domain) {
            return;
        }

        getMpassSchoolNames(group).forEach((schoolName) => {
            assignPreconfiguredSchoolDomain(
                domainBySchool,
                schoolName,
                domain,
                `MPASSid title "${title}"`
            );
        });
    });

    return domainBySchool;
}

let preconfiguredSchoolDomains = Object.create(null);

async function initPreconfiguredSchoolDomains() {
    const domainBySchool = Object.create(null);

    try {
        const mpassGroups = await loadMpassGroups();
        buildMpassTitlePreconfiguredSchoolDomains(
            mpassGroups,
            preconfiguredMpassTitleDomains,
            domainBySchool
        );
    } catch (e) {
        console.warn('Oikotie: Could not load MPASSid grouped domain config:', e);
    }

    buildExplicitPreconfiguredSchoolDomains(preconfiguredSchoolDomainGroups, domainBySchool);
    preconfiguredSchoolDomains = domainBySchool;
    return preconfiguredSchoolDomains;
}

function getLockedSchoolDomain(schoolName) {
    return preconfiguredSchoolDomains[(schoolName || '').trim()] || '';
}

function clearNode(node) {
    while (node?.firstChild) {
        node.removeChild(node.firstChild);
    }
}

function hideUnsupportedSchoolMessage(messageElement) {
    messageElement?.classList.remove('show');
    clearNode(messageElement);
}

function showUnsupportedSchoolMessage(messageElement, lang) {
    if (!messageElement) {
        return;
    }

    clearNode(messageElement);

    const title = document.createElement('strong');
    title.textContent = t(lang, 'setupUnsupportedSchoolTitle');

    const description = document.createElement('span');
    description.textContent = t(lang, 'setupUnsupportedSchoolDescription');

    const supportLink = document.createElement('a');
    supportLink.href = schoolSupportRequestUrl;
    supportLink.target = '_blank';
    supportLink.rel = 'noopener noreferrer';
    supportLink.textContent = t(lang, 'setupRequestSchoolSupport');

    messageElement.appendChild(title);
    messageElement.appendChild(description);
    messageElement.appendChild(document.createTextNode(' '));
    messageElement.appendChild(supportLink);
    messageElement.classList.add('show');
}

function updateUnsupportedSchoolMessage(schoolName, messageElement, lang, { selected = false } = {}) {
    if (selected && schoolName && !getLockedSchoolDomain(schoolName)) {
        showUnsupportedSchoolMessage(messageElement, lang);
        return;
    }

    hideUnsupportedSchoolMessage(messageElement);
}

// The login address always comes from the school list - a typed one is never
// saved - so the field is only a read-only confirmation, shown once a
// supported school is picked. An empty, editable box before that read as a
// step the user had to fill in.
function setDomainFieldVisible(domainInput, visible) {
    const group = domainInput.closest('.form-group');
    if (group) {
        group.hidden = !visible;
    }
}

// Says beforehand that Save brings up the browser's own permission question,
// only when it really will.
async function updatePermissionHint(domainInput, domain) {
    const hint = document.getElementById('permissionHint');
    hint.hidden = true;
    if (!domain) return;

    const optionalOrigins = extensionApi.runtime.getManifest()?.optional_host_permissions || [];
    if (!optionalOrigins.includes('https://*/adfs/ls/*')) return;
    try {
        const granted = await extensionApi.permissions.contains({ origins: [getAdfsPattern(domain)] });
        // The user may have picked another school while the browser answered.
        if (domainInput.dataset.lockedDomain === domain) hint.hidden = granted;
    } catch (error) {
        console.error('Oikotie: could not check the login page permission', error);
    }
}

function applySchoolDomainRules(schoolName, domainInput, { selected = false } = {}) {
    const lockedDomain = getLockedSchoolDomain(schoolName);
    const previousLockedDomain = domainInput.dataset.lockedDomain || '';
    const normalizedSchoolName = (schoolName || '').trim();

    if (lockedDomain) {
        domainInput.value = lockedDomain;
        domainInput.disabled = true;
        domainInput.required = true;
        domainInput.dataset.lockedDomain = lockedDomain;
        delete domainInput.dataset.unsupportedSchool;
        setDomainFieldVisible(domainInput, true);
        updatePermissionHint(domainInput, lockedDomain);
        return true;
    }

    setDomainFieldVisible(domainInput, false);
    updatePermissionHint(domainInput, '');

    if (previousLockedDomain && normalizeDomain(domainInput.value) === previousLockedDomain) {
        domainInput.value = '';
    }

    if (selected && normalizedSchoolName) {
        domainInput.value = '';
        domainInput.disabled = true;
        domainInput.required = false;
        domainInput.dataset.unsupportedSchool = 'true';
        delete domainInput.dataset.lockedDomain;
        return false;
    }

    domainInput.value = '';
    domainInput.disabled = true;
    domainInput.required = false;
    delete domainInput.dataset.lockedDomain;
    delete domainInput.dataset.unsupportedSchool;
    return false;
}

async function ensureAdfsPermission(domain) {
    const optionalOrigins = extensionApi.runtime.getManifest()?.optional_host_permissions || [];
    const supportsOptionalAdfs = optionalOrigins.includes('https://*/adfs/ls/*');

    if (!supportsOptionalAdfs || !extensionApi.permissions?.request) {
        return true;
    }

    const pattern = getAdfsPattern(domain);
    try {
        // Firefox/Zen requires permissions.request() to stay directly tied to
        // the Save click. A permissions.contains() await before this can cause
        // the prompt to fail without appearing.
        return await extensionApi.permissions.request({ origins: [pattern] });
    } catch (error) {
        console.error('Oikotie: Failed to request ADFS permission', error);
        return false;
    }
}

function buildSchoolNamesFromMpassGroups(groups) {
    const schoolNames = new Set();

    groups.forEach((group) => {
        getMpassSchoolNames(group).forEach((schoolName) => {
            schoolNames.add(schoolName);
        });
    });

    return Array.from(schoolNames).sort((a, b) =>
        a.localeCompare(b, 'fi', { sensitivity: 'base' })
    );
}

async function loadSchoolNames() {
    try {
        const mpassGroups = await loadMpassGroups();
        return buildSchoolNamesFromMpassGroups(mpassGroups);
    } catch (e) {
        console.error('Failed to load school names:', e);
        return [];
    }
}

// Initialize school selector
async function initSchoolSelector(getCurrentLang) {
    const searchInput = document.getElementById('schoolSearch');
    const dropdown = document.getElementById('schoolDropdown');
    const schoolNameHidden = document.getElementById('schoolName');
    const domainInput = document.getElementById('adfsDomain');
    const unsupportedSchoolMessage = document.getElementById('unsupportedSchoolMessage');
    let allSchoolNames = [];
    let searchableSchoolNames = [];

    const errorMessage = document.getElementById('schoolErrorMessage');

    let activeIndex = -1;

    function setOpen(open) {
        dropdown.classList.toggle('active', open);
        searchInput.setAttribute('aria-expanded', String(open));
        if (!open) setActive(-1);
    }

    function options() {
        return Array.from(dropdown.querySelectorAll('.school-option'));
    }

    function setActive(index) {
        const list = options();
        activeIndex = list.length ? Math.max(-1, Math.min(index, list.length - 1)) : -1;
        list.forEach((option, i) => {
            const active = i === activeIndex;
            option.classList.toggle('is-active', active);
            option.setAttribute('aria-selected', String(active));
            if (active) option.scrollIntoView({ block: 'nearest' });
        });
        if (activeIndex >= 0) {
            searchInput.setAttribute('aria-activedescendant', list[activeIndex].id);
        } else {
            searchInput.removeAttribute('aria-activedescendant');
        }
    }

    function selectSchool(schoolName) {
        searchInput.value = schoolName;
        schoolNameHidden.value = schoolName;
        applySchoolDomainRules(schoolName, domainInput, { selected: true });
        updateUnsupportedSchoolMessage(schoolName, unsupportedSchoolMessage, getCurrentLang(), { selected: true });
        hideErrorMessage();
        setOpen(false);
        searchInput.dispatchEvent(new Event('schoolpicked', { bubbles: true }));
    }

    function clearDropdown() {
        while (dropdown.firstChild) {
            dropdown.removeChild(dropdown.firstChild);
        }
    }

    function showDropdownMessage(className, message) {
        clearDropdown();
        const node = document.createElement('div');
        node.className = className;
        node.textContent = message;
        dropdown.appendChild(node);
    }

    function showErrorMessage(message) {
        errorMessage.textContent = message;
        errorMessage.classList.add('show');
    }

    function hideErrorMessage() {
        errorMessage.classList.remove('show');
        errorMessage.textContent = '';
    }

    function translate(key) {
        return t(getCurrentLang(), key);
    }

    function getSchoolSearchMatch(entry, normalizedFilter) {
        if (!normalizedFilter) {
            return { rank: 0, index: 0 };
        }

        if (entry.normalizedName === normalizedFilter) {
            return { rank: 0, index: 0 };
        }

        if (entry.normalizedName.startsWith(normalizedFilter)) {
            return { rank: 1, index: 0 };
        }

        const wordPrefixIndex = entry.normalizedWords.findIndex((word) =>
            word.startsWith(normalizedFilter)
        );
        if (wordPrefixIndex !== -1) {
            return { rank: 2, index: wordPrefixIndex };
        }

        const includesIndex = entry.normalizedName.indexOf(normalizedFilter);
        if (includesIndex !== -1) {
            return { rank: 3, index: includesIndex };
        }

        return null;
    }

    // Show loading state
    showDropdownMessage('school-loading', translate('setupSchoolLoading'));

    allSchoolNames = await loadSchoolNames();
    searchableSchoolNames = allSchoolNames.map((schoolName) => ({
        schoolName,
        normalizedName: normalizeSchoolSearchValue(schoolName),
        normalizedWords: normalizeSchoolSearchValue(schoolName).split(/\s+/).filter(Boolean)
    }));

    if (allSchoolNames.length === 0) {
        setOpen(false);
        showErrorMessage(translate('setupSchoolLoadError'));
        return;
    }

    hideErrorMessage();

    // Render schools based on filter
    function renderSchools(filter = '') {
        const normalizedFilter = normalizeSchoolSearchValue(filter);
        const filtered = searchableSchoolNames
            .map((entry) => ({
                ...entry,
                match: getSchoolSearchMatch(entry, normalizedFilter)
            }))
            .filter(({ match }) => match)
            .sort((a, b) =>
                a.match.rank - b.match.rank ||
                a.match.index - b.match.index ||
                a.schoolName.localeCompare(b.schoolName, 'fi', { sensitivity: 'base' })
            );

        if (filtered.length === 0) {
            showDropdownMessage('school-error', translate('setupSchoolNotFound'));
            return;
        }

        clearDropdown();
        filtered.slice(0, 50).forEach(({ schoolName, normalizedName }, index) => {
            const option = document.createElement('div');
            option.className = 'school-option';
            option.id = `school-option-${index}`;
            option.setAttribute('role', 'option');
            option.setAttribute('aria-selected', 'false');
            option.dataset.school = schoolName;
            // Bold the part that matched, when it maps one to one onto the name.
            const at = normalizedFilter ? normalizedName.indexOf(normalizedFilter) : -1;
            if (at >= 0 && normalizedName.length === schoolName.length) {
                const mark = document.createElement('mark');
                mark.textContent = schoolName.slice(at, at + normalizedFilter.length);
                option.append(schoolName.slice(0, at), mark, schoolName.slice(at + normalizedFilter.length));
            } else {
                option.textContent = schoolName;
            }
            option.addEventListener('mousedown', (event) => event.preventDefault());
            option.addEventListener('click', () => selectSchool(schoolName));
            dropdown.appendChild(option);
        });
        setActive(0);
    }

    // Load stored school name
    try {
        const stored = await extensionApi.storage.sync.get({ schoolName: '' });
        if (stored.schoolName) {
            searchInput.value = stored.schoolName;
            schoolNameHidden.value = stored.schoolName;
            applySchoolDomainRules(stored.schoolName, domainInput, { selected: true });
            updateUnsupportedSchoolMessage(stored.schoolName, unsupportedSchoolMessage, getCurrentLang(), {
                selected: true
            });
        }
    } catch (e) {
        console.error('Error loading stored school:', e);
    }

    // Search on input
    searchInput.addEventListener('input', (e) => {
        const filter = e.target.value.trim();
        schoolNameHidden.value = '';
        applySchoolDomainRules(filter, domainInput);
        hideUnsupportedSchoolMessage(unsupportedSchoolMessage);

        if (filter.length === 0) {
            setOpen(false);
            return;
        }

        hideErrorMessage();
        renderSchools(filter);
        setOpen(true);
    });

    searchInput.addEventListener('keydown', (event) => {
        const open = dropdown.classList.contains('active');
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open && searchInput.value.trim()) {
                renderSchools(searchInput.value.trim());
                setOpen(true);
                return;
            }
            setActive(activeIndex + (event.key === 'ArrowDown' ? 1 : -1));
        } else if (event.key === 'Enter' && open) {
            const option = options()[activeIndex];
            if (option) {
                event.preventDefault();
                selectSchool(option.dataset.school);
            }
        } else if (event.key === 'Escape' && open) {
            event.preventDefault();
            setOpen(false);
        }
    });

    // Show dropdown on focus
    searchInput.addEventListener('focus', () => {
        if (searchInput.value.trim().length > 0 && !schoolNameHidden.value) {
            renderSchools(searchInput.value.trim());
            setOpen(true);
        }
    });

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (e.target.id !== 'schoolSearch' && !dropdown.contains(e.target)) {
            setOpen(false);
        }
    });

    setOpen(false);
    return { schoolNames: allSchoolNames };
}

document.addEventListener('DOMContentLoaded', async function () {
    const searchInput = document.getElementById('schoolSearch');
    const schoolNameHidden = document.getElementById('schoolName');
    const domainInput = document.getElementById('adfsDomain');
    const form = document.getElementById('setupForm');
    const saveBtn = document.getElementById('saveBtn');
    const successMsg = document.getElementById('successMsg');
    const savedNote = document.getElementById('savedNote');
    const versionDisplay = document.getElementById('versionDisplay');
    const services = globalThis.OikotieServices || {};

    function showFormError(message) {
        successMsg.textContent = message;
        successMsg.classList.add('show');
    }

    function hideFormError() {
        successMsg.classList.remove('show');
        successMsg.textContent = '';
    }

    function markUnsaved() {
        if (!saveBtn.classList.contains('is-saved')) return;
        resetSaved(saveBtn, t(currentLang, 'setupSaveBtn'));
        savedNote.textContent = '';
    }

    form.addEventListener('input', markUnsaved);
    form.addEventListener('schoolpicked', markUnsaved);

    let currentLang = await getLanguage();
    setRadioValue('lang', currentLang);
    applyTranslations(currentLang);

    let storageResult = { schoolName: '', adfsDomain: '' };
    try {
        storageResult = await extensionApi.storage.sync.get({
            schoolName: '',
            adfsDomain: '',
            novaRole: services.DEFAULT_NOVA_ROLE || 'student',
            studeoLevel: services.DEFAULT_STUDEO_LEVEL || 'secondary'
        });
        if (storageResult.adfsDomain) domainInput.value = storageResult.adfsDomain;
        setRadioValue('novaRole', storageResult.novaRole);
        setRadioValue('studeoLevel', storageResult.studeoLevel);
    } catch (e) {
        console.error('Error loading settings:', e);
    }

    await initPreconfiguredSchoolDomains();
    applySchoolDomainRules(storageResult.schoolName, domainInput, {
        selected: Boolean((storageResult.schoolName || '').trim())
    });

    if (versionDisplay) {
        const version = extensionApi.runtime.getManifest()?.version || '';
        versionDisplay.textContent = version ? `Oikotie v${version}` : 'Oikotie';
    }

    // Initialize school selector
    const selector = await initSchoolSelector(() => currentLang);
    document.body.classList.remove('loading');
    const knownSchools = new Map((selector?.schoolNames || []).map((name) => [normalizeSchoolSearchValue(name), name]));

    async function switchLanguage(lang) {
        currentLang = lang;
        try {
            await setLanguage(lang);
        } catch (e) {
            console.error('Error saving language:', e);
        }
        applyTranslations(currentLang);
        if (saveBtn.classList.contains('is-saved')) {
            showSaved(saveBtn, t(currentLang, 'setupSuccessMsg'));
            savedNote.textContent = t(currentLang, 'setupSavedNote');
        }
        updateUnsupportedSchoolMessage(
            schoolNameHidden.value,
            document.getElementById('unsupportedSchoolMessage'),
            currentLang,
            { selected: Boolean((schoolNameHidden.value || '').trim()) }
        );
    }

    document.querySelectorAll('input[name="lang"]').forEach((input) => {
        input.addEventListener('change', () => switchLanguage(getRadioValue('lang', 'fi')));
    });

    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        // Only a school from the list can be saved: MPASSid matches it by name,
        // so a typo would leave the flow stuck there. A typed name that exactly
        // matches one counts as picking it.
        const typed = knownSchools.get(normalizeSchoolSearchValue(searchInput.value));
        const schoolName = (schoolNameHidden.value || typed || (knownSchools.size === 0 ? searchInput.value : '') || '').trim();
        if (!schoolName) {
            showFormError(t(currentLang, searchInput.value.trim() ? 'setupPickSchool' : 'setupChooseSchool'));
            searchInput.focus();
            return;
        }
        const lockedDomain = getLockedSchoolDomain(schoolName);
        const schoolSupported = Boolean(lockedDomain);
        const domain = schoolSupported ? normalizeDomain(domainInput.value || lockedDomain) : '';
        
        if (!schoolName || (schoolSupported && !domain)) {
            showFormError(t(currentLang, 'setupSaveError'));
            return;
        }

        hideFormError();
        markUnsaved();
        saveBtn.disabled = true;
        try {
            if (schoolSupported) {
                const granted = await ensureAdfsPermission(domain);
                if (!granted) {
                    showFormError(t(currentLang, 'setupPermissionRequired'));
                    saveBtn.disabled = false;
                    return;
                }
            }

            await extensionApi.storage.sync.set({
                schoolName,
                adfsDomain: domain,
                schoolSupported,
                novaRole: getRadioValue('novaRole', services.DEFAULT_NOVA_ROLE || 'student'),
                studeoLevel: getRadioValue('studeoLevel', services.DEFAULT_STUDEO_LEVEL || 'secondary')
            });
            try {
                await extensionApi.runtime.sendMessage({ action: 'syncAdfsAutomation' });
            } catch (e) {
                // storage.onChanged in the background script covers this as a fallback.
            }
            showSaved(saveBtn, t(currentLang, 'setupSuccessMsg'));
            savedNote.textContent = t(currentLang, 'setupSavedNote');
            saveBtn.disabled = false;
        } catch (err) {
            console.error('Error saving:', err);
            showFormError(t(currentLang, 'setupSaveError'));
            saveBtn.disabled = false;
        }
    });
});
