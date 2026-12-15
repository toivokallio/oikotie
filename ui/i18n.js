// i18n – translations for the Oikotie extension

const translations = {
    en: {
        // Setup page
        setupPageTitle: 'Settings',
        setupSchoolLabel: 'School name',
        setupSchoolPlaceholder: 'Search for your school',
        setupDomainLabel: 'Login domain',
        setupDomainHint: 'Filled in automatically from your school.',
        setupSaveBtn: 'Save',
        setupSuccessMsg: 'Saved',
        setupSupportedSchool: 'Fully supported',
        setupPickSchool: 'Pick your school from the list.',
        setupChooseSchool: 'Choose your school first.',
        setupSaveError: 'Save failed.',
        setupPermissionRequired: 'Please allow the login domain permission to enable auto login.',
        setupSchoolLoading: 'Loading schools...',
        setupSchoolLoadError: 'Could not load schools. You can type your school name manually.',
        setupSchoolNotFound: 'No schools found.',
        setupUnsupportedSchoolTitle: 'Oikotie takes you as far as your school\'s login page.',
        setupUnsupportedSchoolDescription: 'Sign in there yourself. Oikotie can\'t press the final Sign in button for this school yet.',
        setupRequestSchoolSupport: 'Request full support for your school',
        setupNovaRoleLabel: 'Who are you on Nova?',
        setupNovaRoleHint: 'Nova asks this before you can sign in. Oikotie answers for you.',
        setupNovaRoleStudent: 'Student',
        setupNovaRoleStudentDetail: 'Upper secondary or adult education',
        setupNovaRolePupil: 'Pupil',
        setupNovaRolePupilDetail: 'Primary or lower secondary',
        setupNovaRoleTeacher: 'Teacher',
        setupNovaRoleTeacherDetail: 'Or other school staff',
        setupStudeoLevelLabel: 'Your level on Studeo',
        setupStudeoLevelHint: 'Studeo asks this on the way to MPASSid. Oikotie answers for you.',
        setupStudeoLevelSecondary: 'Secondary',
        setupStudeoLevelSecondaryDetail: 'Grades 7–9 and upper secondary',
        setupStudeoLevelElementary: 'Primary',
        setupStudeoLevelElementaryDetail: 'Grades 1–6',
        setupSourceCode: 'Source code',
        setupLangLabel: 'Language',
        setupSectionSchool: 'School',
        setupBrandHeadline: 'Sign in without the detours.',
        setupBrandBody: 'Pick your school once. Oikotie clicks through the in-between steps of Kampus, Nova and Studeo for you.',
        setupPasswordNote: 'Oikotie never handles your password. It uses your browser\'s own autofill.',
        setupLangFi: 'Suomi',
        setupLangEn: 'English',

        // Popup page
        popupStatusOn: 'Oikotie is on',
        popupStatusOff: 'Oikotie is off',
        popupUnsupportedNote: 'Oikotie takes you to your school\'s login page. You sign in there yourself.',
        popupSetupTitle: 'Choose your school',
        popupSetupBody: 'Oikotie needs your school before it can sign you in.',
        popupSetupAction: 'Choose school',
        popupTitle: 'Oikotie',
        popupEnableToggle: 'Auto login',
        popupAutoLoginDescription: 'Enable automatic login',
        popupAutofillToggle: 'Continue when your browser fills in the password',
        popupAutofillDescription: 'Continue login when browser fills saved username and password',
        popupServicesTitle: 'Services',
        popupNotSet: '-',
        popupChangeSettings: 'Settings',
        popupReportBug: 'Report a bug',
        popupFeedback: 'Give feedback',

        // Shared labels
        commonLoggingInLabel: 'Logging in…',
        commonStepSchool: 'School',

        // MPASS page
        mpassSchoolRequiredTitle: 'School selection required',
        mpassSchoolRequiredDescription: 'Select a school in the extension settings so the login process can continue.',
        mpassSchoolRequiredAction: 'Open settings',

        // ADFS page
        adfsContinueTitle: 'Click anywhere or press any key to continue...',
        adfsContinueDescription: 'Chrome protects autofilled passwords by not exposing them to the page until the login form is interacted with. Clicking anywhere or pressing any key lets the browser finish applying the saved credentials, so the extension can continue logging in.',
    },
    fi: {
        // Setup page
        setupPageTitle: 'Asetukset',
        setupSchoolLabel: 'Koulun nimi',
        setupSchoolPlaceholder: 'Hae koulusi nimellä',
        setupDomainLabel: 'Kirjautumisosoite',
        setupDomainHint: 'Täytetty automaattisesti koulusi perusteella.',
        setupSaveBtn: 'Tallenna',
        setupSuccessMsg: 'Tallennettu',
        setupSupportedSchool: 'Täysi tuki',
        setupPickSchool: 'Valitse koulu listasta.',
        setupChooseSchool: 'Valitse ensin koulusi.',
        setupSaveError: 'Tallennus epäonnistui.',
        setupPermissionRequired: 'Salli kirjautumisosoitteen käyttöoikeus, jotta automaattinen kirjautuminen toimii.',
        setupSchoolLoading: 'Ladataan kouluja...',
        setupSchoolLoadError: 'Kouluja ei voitu ladata. Voit kirjoittaa koulun nimen manuaalisesti.',
        setupSchoolNotFound: 'Kouluja ei löytynyt.',
        setupUnsupportedSchoolTitle: 'Oikotie vie sinut koulusi kirjautumissivulle asti.',
        setupUnsupportedSchoolDescription: 'Kirjaudu siellä itse. Viimeistä Kirjaudu-painiketta Oikotie ei vielä osaa painaa tälle koululle.',
        setupRequestSchoolSupport: 'Ehdota koululle täyttä tukea',
        setupNovaRoleLabel: 'Kuka olet Novassa?',
        setupNovaRoleHint: 'Nova kysyy tätä ennen kirjautumista. Oikotie vastaa puolestasi.',
        setupNovaRoleStudent: 'Opiskelija',
        setupNovaRoleStudentDetail: 'Lukio tai aikuisopiskelu',
        setupNovaRolePupil: 'Oppilas',
        setupNovaRolePupilDetail: 'Alakoulu tai yläkoulu',
        setupNovaRoleTeacher: 'Opettaja',
        setupNovaRoleTeacherDetail: 'Tai muu koulun henkilökunta',
        setupStudeoLevelLabel: 'Kouluasteesi Studeossa',
        setupStudeoLevelHint: 'Studeo kysyy tätä matkalla MPASSidiin. Oikotie vastaa puolestasi.',
        setupStudeoLevelSecondary: 'Yläkoulu tai lukio',
        setupStudeoLevelSecondaryDetail: 'Luokat 7–9 ja lukio',
        setupStudeoLevelElementary: 'Alakoulu',
        setupStudeoLevelElementaryDetail: 'Luokat 1–6',
        setupSourceCode: 'Lähdekoodi',
        setupLangLabel: 'Kieli',
        setupSectionSchool: 'Koulu',
        setupBrandHeadline: 'Kirjautuminen ilman kiertoteitä.',
        setupBrandBody: 'Valitse koulusi kerran. Oikotie klikkaa Kampuksen, Novan ja Studeon välivaiheet puolestasi.',
        setupPasswordNote: 'Oikotie ei koskaan käsittele salasanaasi. Se käyttää selaimen omaa automaattista täyttöä.',
        setupLangFi: 'Suomi',
        setupLangEn: 'English',

        // Popup page
        popupStatusOn: 'Oikotie on päällä',
        popupStatusOff: 'Oikotie on pois päältä',
        popupUnsupportedNote: 'Oikotie vie sinut koulusi kirjautumissivulle. Kirjaudu siellä itse.',
        popupSetupTitle: 'Valitse koulusi',
        popupSetupBody: 'Oikotie tarvitsee koulusi, jotta se voi kirjautua puolestasi.',
        popupSetupAction: 'Valitse koulu',
        popupTitle: 'Oikotie',
        popupEnableToggle: 'Automaattinen kirjautuminen',
        popupAutoLoginDescription: 'Ota automaattinen kirjautuminen käyttöön',
        popupAutofillToggle: 'Jatka, kun selain täyttää salasanan',
        popupAutofillDescription: 'Jatka kirjautumista, kun selain täyttää tallennetun käyttäjänimen ja salasanan',
        popupServicesTitle: 'Palvelut',
        popupNotSet: '-',
        popupChangeSettings: 'Asetukset',
        popupReportBug: 'Ilmoita ongelmasta',
        popupFeedback: 'Anna palautetta',

        // Shared labels
        commonLoggingInLabel: 'Kirjaudutaan…',
        commonStepSchool: 'Koulu',

        // MPASS page
        mpassSchoolRequiredTitle: 'Koulua ei ole valittu',
        mpassSchoolRequiredDescription: 'Valitse koulu laajennuksen asetuksista jotta kirjautumisprosessi voi jatkua.',
        mpassSchoolRequiredAction: 'Avaa asetukset',

        // ADFS page
        adfsContinueTitle: 'Jatka klikkaamalla mistä tahansa tai painamalla mitä tahansa näppäintä...',
        adfsContinueDescription: 'Chrome suojaa selaimen automaattisesti täyttämiä salasanoja eikä anna sivun nähdä niitä ennen kuin kirjautumislomaketta käytetään. Klikkaaminen tai näppäimen painaminen antaa selaimen viimeistellä tallennettujen tunnusten täyttämisen, jotta laajennus voi jatkaa kirjautumista.',
    },
};

const extensionApi = globalThis.browser || globalThis.chrome;

async function getLanguage() {
    try {
        const result = await extensionApi.storage.sync.get({ language: 'fi' });
        return result.language === 'en' ? 'en' : 'fi';
    } catch (e) {
        return 'fi';
    }
}

async function setLanguage(lang) {
    await extensionApi.storage.sync.set({ language: lang });
}

function t(lang, key) {
    const dict = translations[lang] || translations.fi;
    return dict[key] ?? key;
}

function applyTranslations(lang, scope) {
    const root = scope && scope.querySelectorAll ? scope : document;
    const dict = translations[lang] || translations.fi;
    root.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        const value = dict[key];
        if (value != null) {
            if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.getAttribute('data-i18n-attr')) {
                const attr = el.getAttribute('data-i18n-attr') || 'placeholder';
                el.setAttribute(attr, value);
            } else {
                el.textContent = value;
            }
            if (key === 'setupPageTitle' && el.tagName === 'TITLE') {
                document.title = value;
            }
        }
    });
    root.querySelectorAll('[data-i18n-label]').forEach((el) => {
        const value = dict[el.getAttribute('data-i18n-label')];
        if (value != null) {
            el.setAttribute('aria-label', value);
            if (el.hasAttribute('title')) el.setAttribute('title', value);
        }
    });
    if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.lang = lang === 'en' ? 'en' : 'fi';
    }
}
