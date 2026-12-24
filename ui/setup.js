// Setup page – user enters their municipality's ADFS domain and selects school
// Uses extensionApi from i18n.js (loaded first)

// The language, Nova role and Studeo level pickers are radio groups.
function getRadioValue(name, fallback) {
    const checked = document.querySelector(`input[name="${name}"]:checked`);
    return checked ? checked.value : fallback;
}

function setRadioValue(name, value) {
    const input = Array.from(document.querySelectorAll(`input[name="${name}"]`)).find((option) => option.value === value)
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

const schoolSupportRequestUrl = 'https://oikotie.app/koulu';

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

// Every school in MPASSid's list as { name, label, title }. The label is what
// the user picks and what gets saved: the name, or "Name (Town)" when several
// towns have a school by that name. MPASSid's own picker shows and finds
// schools as "Name (Town)", so scripts/mpass-content.js can pick the right one.
function buildSchools(groups) {
    const schools = [];
    groups.forEach((group) => {
        const title = typeof group?.title === 'string' ? group.title.trim() : '';
        const names = (Array.isArray(group?.schools) ? group.schools : [])
            .map((school) => (typeof school === 'string' ? school : school?.school))
            .filter((name) => typeof name === 'string' && name.trim());
        names.forEach((name) => schools.push({ name: name.trim(), title, label: name.trim() }));
        // A group with no schools is itself the entry, shown without a town.
        if (names.length === 0 && typeof group?.name === 'string' && group.name.trim()) {
            schools.push({ name: group.name.trim(), title, label: group.name.trim(), isGroup: true });
        }
    });

    const titlesByName = new Map();
    schools.forEach(({ name, title, isGroup }) => {
        if (isGroup) return;
        const key = normalizeSchoolSearchValue(name).replace(/\s+/g, ' ');
        titlesByName.set(key, (titlesByName.get(key) || new Set()).add(title));
    });

    const byLabel = new Map();
    schools.forEach((school) => {
        const towns = titlesByName.get(normalizeSchoolSearchValue(school.name).replace(/\s+/g, ' '));
        if (!school.isGroup && school.title && towns.size > 1) {
            school.label = `${school.name} (${school.title})`;
        }
        if (!byLabel.has(school.label)) byLabel.set(school.label, school);
    });
    return Array.from(byLabel.values());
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
    const schools = buildSchools(groups);
    groups.forEach((group) => {
        const title = typeof group?.title === 'string' ? group.title.trim() : '';
        const domain = normalizeDomain(domainsByTitle[title] || '');

        if (!title || !domain) {
            return;
        }

        schools.filter((school) => school.title === title).forEach((school) => {
            assignPreconfiguredSchoolDomain(
                domainBySchool,
                school.label,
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

// Login sites the browser keeps Oikotie off. Known before Save is pressed,
// because nothing can be awaited between the click and the question.
let missingSites = [];

// Says beforehand that Save brings up the browser's own permission question,
// only when it really will.
async function updatePermissionHint(domainInput, domain) {
    const hint = document.getElementById('permissionHint');
    hint.hidden = !missingSites.length;
    if (!domain || missingSites.length) return;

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

async function ensurePermissions(domain) {
    const origins = [...missingSites];
    const optionalOrigins = extensionApi.runtime.getManifest()?.optional_host_permissions || [];
    const supportsOptionalAdfs = optionalOrigins.includes('https://*/adfs/ls/*');

    if (domain && supportsOptionalAdfs) {
        origins.push(getAdfsPattern(domain));
    }
    const granted = await siteAccess.request(origins);
    if (granted) missingSites = [];
    return granted;
}

function buildSchoolNamesFromMpassGroups(groups) {
    return buildSchools(groups).map((school) => school.label).sort((a, b) =>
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

    // The key stays on the element, so switching the language translates it.
    function showErrorMessage(key) {
        errorMessage.dataset.message = key;
        errorMessage.textContent = translate(key);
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

        // Every word typed starts some word of the name, in any order.
        const typedWords = normalizedFilter.split(/[\s()]+/).filter(Boolean);
        if (typedWords.length && typedWords.every((typed) => entry.normalizedWords.some((word) => word.startsWith(typed)))) {
            return { rank: 4, index: 0 };
        }

        return null;
    }

    // Show loading state
    showDropdownMessage('school-loading', translate('setupSchoolLoading'));

    allSchoolNames = await loadSchoolNames();
    searchableSchoolNames = allSchoolNames.map((schoolName) => ({
        schoolName,
        normalizedName: normalizeSchoolSearchValue(schoolName),
        normalizedWords: normalizeSchoolSearchValue(schoolName).split(/[\s()]+/).filter(Boolean)
    }));

    if (allSchoolNames.length === 0) {
        setOpen(false);
        showErrorMessage('setupSchoolLoadError');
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
        // Saved before towns were shown, and several towns have this name: ask
        // again. The name stays in the box, so clicking it lists the towns.
        // Old versions saved whatever was typed: another capital is still the
        // same school, and a name no longer on the list has to be picked again.
        if (typeof stored.schoolName !== 'string') stored.schoolName = '';
        stored.schoolName = stored.schoolName.trim();
        if (stored.schoolName && !allSchoolNames.includes(stored.schoolName)) {
            const wanted = normalizeSchoolSearchValue(stored.schoolName);
            const same = allSchoolNames.filter((name) => normalizeSchoolSearchValue(name) === wanted);
            if (same.length === 1) stored.schoolName = same[0];
        }
        if (stored.schoolName && !allSchoolNames.includes(stored.schoolName)) {
            const prefix = `${normalizeSchoolSearchValue(stored.schoolName)} (`;
            const needsTown = allSchoolNames.some((name) => normalizeSchoolSearchValue(name).startsWith(prefix));
            searchInput.value = stored.schoolName;
            applySchoolDomainRules('', domainInput);
            showErrorMessage(needsTown ? 'setupSchoolNeedsTown' : 'setupSchoolGone');
        } else if (stored.schoolName) {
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

    // Leaving the box with Tab closes the list, which would cover what's next.
    searchInput.addEventListener('blur', () => setOpen(false));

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
    const settingsView = document.getElementById('settingsView');
    const savedView = document.getElementById('savedView');
    const versionDisplay = document.getElementById('versionDisplay');
    const services = globalThis.OikotieServices || {};

    function showFormError(key) {
        successMsg.dataset.message = key;
        successMsg.textContent = t(currentLang, key);
        successMsg.classList.add('show');
    }

    function hideFormError() {
        successMsg.classList.remove('show');
        successMsg.textContent = '';
    }

    // Once saved, the page shows only that, and how to get back here later.
    function showSavedView(saved) {
        settingsView.hidden = saved;
        savedView.hidden = !saved;
        const title = document.querySelector('title');
        title.dataset.i18n = saved ? 'setupSavedTitle' : 'setupPageTitle';
        title.textContent = t(currentLang, title.dataset.i18n);
        window.scrollTo(0, 0);
        // Screen readers read the new heading; without this focus is lost.
        (saved ? savedView : settingsView).querySelector('h1').focus();
    }

    document.getElementById('editSettings').addEventListener('click', () => {
        updatePermissionHint(domainInput, domainInput.dataset.lockedDomain || '');
        showSavedView(false);
    });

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

    missingSites = await siteAccess.missing();
    siteAccess.onChange(async () => {
        missingSites = await siteAccess.missing();
        updatePermissionHint(domainInput, domainInput.dataset.lockedDomain || '');
    });

    await initPreconfiguredSchoolDomains();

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
        document.querySelectorAll('.is-error.show[data-message]').forEach((node) => {
            node.textContent = t(currentLang, node.dataset.message);
        });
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
            hideFormError();
            const schoolError = document.getElementById('schoolErrorMessage');
            // By the school box: that is where the page scrolls.
            schoolError.dataset.message = searchInput.value.trim() ? 'setupPickSchool' : 'setupChooseSchool';
            schoolError.textContent = t(currentLang, schoolError.dataset.message);
            schoolError.classList.add('show');
            searchInput.focus();
            return;
        }
        const lockedDomain = getLockedSchoolDomain(schoolName);
        const schoolSupported = Boolean(lockedDomain);
        const domain = schoolSupported ? normalizeDomain(domainInput.value || lockedDomain) : '';
        
        if (!schoolName || (schoolSupported && !domain)) {
            showFormError('setupSaveError');
            return;
        }

        hideFormError();
        saveBtn.disabled = true;
        try {
            if (!await ensurePermissions(domain)) {
                showFormError('setupPermissionRequired');
                saveBtn.disabled = false;
                return;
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
            showSavedView(true);
            saveBtn.disabled = false;
        } catch (err) {
            console.error('Error saving:', err);
            showFormError('setupSaveError');
            saveBtn.disabled = false;
        }
    });
});
