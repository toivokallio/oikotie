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
        setupSavedTitle: 'Your settings are saved',
        setupSavedNote: 'You can close this tab now.',
        setupSavedLaterTitle: 'You can change the settings anytime',
        setupSavedStepIcon: 'Click the Oikotie icon at the top of your browser.',
        setupSavedStepIconDetail: 'If you don\'t see it, click the puzzle piece first.',
        setupSavedStepSettings: 'Open the settings with this icon.',
        setupSavedEdit: 'Back to settings',
        setupSupportedSchool: 'Oikotie presses every sign-in button at this school.',
        setupPermissionHint: 'When you save, your browser asks for permission for the login pages. Choose Allow.',
        setupPickSchool: 'Pick your school from the list.',
        setupChooseSchool: 'Choose your school first.',
        setupSaveError: 'Save failed.',
        setupPermissionRequired: 'Oikotie can\'t work without permission for the login pages. Press Save again and choose Allow.',
        setupSchoolLoading: 'Loading schools...',
        setupSchoolLoadError: 'The school list didn\'t load. You can type your school\'s name yourself.',
        setupSchoolNotFound: 'No school by that name.',
        setupSchoolGone: 'This name isn\'t on the school list any more. Pick your school again.',
        setupSchoolNeedsTown: 'Several towns have a school by this name. Pick yours from the list.',
        setupUnsupportedSchoolTitle: 'Oikotie takes you as far as your school\'s login page.',
        setupUnsupportedSchoolDescription: 'Press Sign in there yourself. Oikotie can\'t do that button at this school, at least not yet.',
        setupRequestSchoolSupport: 'Ask us to add your school',
        setupNovaRoleLabel: 'Who are you on Nova?',
        setupNovaRoleHint: 'Nova asks this and Oikotie answers for you. If you don\'t use Nova, skip this.',
        setupNovaRoleStudent: 'Student',
        setupNovaRoleStudentDetail: 'Upper secondary or adult education',
        setupNovaRolePupil: 'Pupil',
        setupNovaRolePupilDetail: 'Primary or lower secondary',
        setupNovaRoleTeacher: 'Teacher',
        setupNovaRoleTeacherDetail: 'Or other school staff',
        setupStudeoLevelLabel: 'Which school level are you on Studeo?',
        setupStudeoLevelHint: 'Studeo asks this and Oikotie answers for you. If you don\'t use Studeo, skip this.',
        setupStudeoLevelSecondary: 'Secondary',
        setupStudeoLevelSecondaryDetail: 'Grades 7–9 and upper secondary',
        setupStudeoLevelElementary: 'Primary',
        setupStudeoLevelElementaryDetail: 'Grades 1–6',
        setupLangLabel: 'Language',
        setupSectionSchool: 'School',
        setupBrandHeadline: 'Sign in without the detours.',
        setupBrandBody: 'Answer these once, and Oikotie presses the sign-in buttons for you from now on.',
        setupPasswordNote: 'Oikotie never saves your password or sends it anywhere.',
        setupLangFi: 'Suomi',
        setupLangEn: 'English',

        // Popup page
        popupStatusOn: 'Oikotie is on',
        popupStatusOff: 'Oikotie is off',
        popupUnsupportedNote: 'Oikotie takes you to your school\'s login page. Press Sign in there yourself.',
        popupAccessTitle: 'Oikotie needs permission',
        popupAccessBody: 'Your browser isn\'t letting Oikotie onto the login pages. Press the button and choose Allow.',
        popupAccessAction: 'Give permission',
        popupSetupTitle: 'Choose your school',
        popupSetupBody: 'Tell Oikotie your school and it takes care of the sign-in buttons.',
        popupSetupAction: 'Choose school',
        popupTitle: 'Oikotie',
        popupEnableToggle: 'Auto login',
        popupAutoLoginDescription: 'Enable automatic login',
        popupAutofillToggle: 'Press Sign in for me',
        popupAutofillInfoLabel: 'What does this mean?',
        popupAutofillInfo: 'Your browser fills in your saved password on your school\'s login page. Oikotie then presses Sign in for you. Turn this off to press it yourself.',
        popupTallyTime: 'You\'ve saved about {time}',
        popupTallyOne: '1 sign-in handled',
        popupTallyMany: '{count} sign-ins handled',
        popupMilestoneTitle: 'sign-ins handled',
        popupMilestoneHint: 'Click to continue',
        popupWrappedTitle: 'Your {year}',
        popupWrappedOpen: 'Watch Wrapped',
        popupWrappedAgain: 'Watch Wrapped {year} again',
        popupServicesTitle: 'Where Oikotie helps',
        popupNotSet: '-',
        popupChangeSettings: 'Settings',
        popupReportBug: 'Report a bug',
        popupFeedback: 'Give feedback',

        // Shared labels
        commonLoggingInLabel: 'Signing you in',
        commonStepSchool: 'School',
        commonSchoolPage: 'Your school\'s login page',
        commonSlow: '{name} is slow right now.',
        commonMilestone: '{count} sign-ins!',
        commonWrapped: 'Your Wrapped {count} is here!',
        commonMilestoneHint: 'Click the Oikotie icon at the top of your browser.',
        commonSignInMyself: 'I\'ll sign in myself',
        commonFailNoResponse: '{name} isn\'t responding',
        commonFailNoResponseBody: 'Sign in yourself this time. Oikotie will try again next time.',
        commonFailNotFound: 'Oikotie got lost',
        commonFailNotFoundBody: 'The page may have changed. Sign in yourself this time.',
        commonFailSchoolNotFound: 'Your school wasn\'t found',
        commonFailSchoolNotFoundBody: 'Sign in yourself this time, then pick your school again in Oikotie\'s settings.',
        commonFailManySchools: 'Which school is yours?',
        commonFailManySchoolsBody: 'Several towns have a school by this name. Pick yours from the list.',
        commonFailLoop: 'Signing in is going in circles',
        commonFailLoopBody: 'Oikotie hopped off. Sign in yourself this time.',
        commonClose: 'Close',
        commonReportProblem: 'Report a problem',

        // MPASS page
        mpassSchoolRequiredTitle: 'Choose your school first',
        mpassSchoolRequiredDescription: 'Oikotie doesn\'t know your school yet.',
        mpassSchoolRequiredAction: 'Open settings',

        // ADFS page
        adfsContinueTitle: 'Click anywhere on the page',
        adfsContinueDescription: 'Your browser only hands over the password then. Oikotie does the rest.',
    },
    fi: {
        // Setup page
        setupPageTitle: 'Asetukset',
        setupSchoolLabel: 'Koulun nimi',
        setupSchoolPlaceholder: 'Hae koulusi nimellä',
        setupDomainLabel: 'Kirjautumisosoite',
        setupDomainHint: 'Täytetty automaattisesti koulusi perusteella.',
        setupSaveBtn: 'Tallenna',
        setupSavedTitle: 'Asetukset on tallennettu',
        setupSavedNote: 'Voit nyt sulkea tämän välilehden.',
        setupSavedLaterTitle: 'Voit muuttaa asetuksia milloin vain',
        setupSavedStepIcon: 'Klikkaa Oikotien kuvaketta selaimen yläreunassa.',
        setupSavedStepIconDetail: 'Jos et näe sitä, klikkaa ensin palapelin palaa.',
        setupSavedStepSettings: 'Avaa asetukset tästä kuvakkeesta.',
        setupSavedEdit: 'Takaisin asetuksiin',
        setupSupportedSchool: 'Oikotie painaa tässä koulussa kaikki kirjautumisen napit.',
        setupPermissionHint: 'Kun tallennat, selain kysyy lupaa kirjautumissivuille. Paina Salli.',
        setupPickSchool: 'Valitse koulu listasta.',
        setupChooseSchool: 'Valitse ensin koulusi.',
        setupSaveError: 'Tallennus epäonnistui.',
        setupPermissionRequired: 'Oikotie ei toimi ilman lupaa kirjautumissivuille. Paina Tallenna uudelleen ja valitse Salli.',
        setupSchoolLoading: 'Ladataan kouluja...',
        setupSchoolLoadError: 'Koululista ei latautunut. Voit kirjoittaa koulun nimen itse.',
        setupSchoolNotFound: 'Tällä nimellä ei löytynyt koulua.',
        setupSchoolGone: 'Tätä nimeä ei enää ole koululistalla. Valitse koulusi uudelleen.',
        setupSchoolNeedsTown: 'Samanniminen koulu on usealla paikkakunnalla. Valitse omasi listasta.',
        setupUnsupportedSchoolTitle: 'Oikotie vie sinut koulusi kirjautumissivulle asti.',
        setupUnsupportedSchoolDescription: 'Paina siellä vielä itse Kirjaudu. Sitä nappia Oikotie ei osaa tässä koulussa, ainakaan vielä.',
        setupRequestSchoolSupport: 'Pyydä, että koulusi lisätään',
        setupNovaRoleLabel: 'Kuka olet Novassa?',
        setupNovaRoleHint: 'Nova kysyy tätä, ja Oikotie vastaa puolestasi. Jos et käytä Novaa, ohita tämä.',
        setupNovaRoleStudent: 'Opiskelija',
        setupNovaRoleStudentDetail: 'Lukio tai aikuisopiskelu',
        setupNovaRolePupil: 'Oppilas',
        setupNovaRolePupilDetail: 'Alakoulu tai yläkoulu',
        setupNovaRoleTeacher: 'Opettaja',
        setupNovaRoleTeacherDetail: 'Tai muu koulun henkilökunta',
        setupStudeoLevelLabel: 'Millä kouluasteella olet Studeossa?',
        setupStudeoLevelHint: 'Studeo kysyy tätä, ja Oikotie vastaa puolestasi. Jos et käytä Studeota, ohita tämä.',
        setupStudeoLevelSecondary: 'Yläkoulu tai lukio',
        setupStudeoLevelSecondaryDetail: 'Luokat 7–9 ja lukio',
        setupStudeoLevelElementary: 'Alakoulu',
        setupStudeoLevelElementaryDetail: 'Luokat 1–6',
        setupLangLabel: 'Kieli',
        setupSectionSchool: 'Koulu',
        setupBrandHeadline: 'Kirjautuminen ilman kiertoteitä.',
        setupBrandBody: 'Kerro nämä kerran, niin Oikotie painaa kirjautumisen napit puolestasi tästä eteenpäin.',
        setupPasswordNote: 'Oikotie ei tallenna salasanaasi eikä lähetä sitä minnekään.',
        setupLangFi: 'Suomi',
        setupLangEn: 'English',

        // Popup page
        popupStatusOn: 'Oikotie on päällä',
        popupStatusOff: 'Oikotie on pois päältä',
        popupUnsupportedNote: 'Oikotie vie sinut koulusi kirjautumissivulle. Paina siellä vielä itse Kirjaudu.',
        popupAccessTitle: 'Oikotie tarvitsee luvan',
        popupAccessBody: 'Selain ei nyt päästä Oikotietä kirjautumissivuille. Paina nappia ja valitse Salli.',
        popupAccessAction: 'Anna lupa',
        popupSetupTitle: 'Valitse koulusi',
        popupSetupBody: 'Kerro, missä koulussa olet, niin Oikotie hoitaa kirjautumisen napit.',
        popupSetupAction: 'Valitse koulu',
        popupTitle: 'Oikotie',
        popupEnableToggle: 'Automaattinen kirjautuminen',
        popupAutoLoginDescription: 'Ota automaattinen kirjautuminen käyttöön',
        popupAutofillToggle: 'Paina Kirjaudu puolestani',
        popupAutofillInfoLabel: 'Mitä tämä tarkoittaa?',
        popupAutofillInfo: 'Selain täyttää tallennetun salasanasi koulusi kirjautumissivulle. Sitten Oikotie painaa Kirjaudu puolestasi. Jos otat tämän pois päältä, painat napin itse.',
        popupTallyTime: 'Olet säästänyt noin {time}',
        popupTallyOne: '1 kirjautuminen hoidettu',
        popupTallyMany: '{count} kirjautumista hoidettu',
        popupMilestoneTitle: 'kirjautumista hoidettu',
        popupMilestoneHint: 'Jatka klikkaamalla',
        popupWrappedTitle: 'Vuotesi {year}',
        popupWrappedOpen: 'Katso Wrapped',
        popupWrappedAgain: 'Katso Wrapped {year} uudelleen',
        popupServicesTitle: 'Missä Oikotie auttaa',
        popupNotSet: '-',
        popupChangeSettings: 'Asetukset',
        popupReportBug: 'Ilmoita ongelmasta',
        popupFeedback: 'Anna palautetta',

        // Shared labels
        commonLoggingInLabel: 'Kirjaudutaan sisään',
        commonStepSchool: 'Koulu',
        commonSchoolPage: 'Koulusi kirjautumissivu',
        commonSlow: '{name} on nyt hidas.',
        commonMilestone: '{count} kirjautumista täynnä!',
        commonWrapped: 'Wrapped {count} on täällä!',
        commonMilestoneHint: 'Klikkaa Oikotien kuvaketta selaimen yläreunassa.',
        commonSignInMyself: 'Kirjaudun itse',
        commonFailNoResponse: '{name} ei vastaa',
        commonFailNoResponseBody: 'Kirjaudu tällä kertaa itse. Oikotie yrittää taas ensi kerralla.',
        commonFailNotFound: 'Oikotie eksyi',
        commonFailNotFoundBody: 'Sivu on ehkä muuttunut. Kirjaudu tällä kertaa itse.',
        commonFailSchoolNotFound: 'Kouluasi ei löytynyt',
        commonFailSchoolNotFoundBody: 'Kirjaudu tällä kertaa itse ja valitse sitten koulusi uudelleen Oikotien asetuksista.',
        commonFailManySchools: 'Mikä näistä on koulusi?',
        commonFailManySchoolsBody: 'Samanniminen koulu on usealla paikkakunnalla. Valitse omasi listasta.',
        commonFailLoop: 'Kirjautuminen kiertää kehää',
        commonFailLoopBody: 'Oikotie hyppäsi kyydistä. Kirjaudu tällä kertaa itse.',
        commonClose: 'Sulje',
        commonReportProblem: 'Ilmoita ongelmasta',

        // MPASS page
        mpassSchoolRequiredTitle: 'Valitse ensin koulusi',
        mpassSchoolRequiredDescription: 'Oikotie ei vielä tiedä, missä koulussa olet.',
        mpassSchoolRequiredAction: 'Avaa asetukset',

        // ADFS page
        adfsContinueTitle: 'Klikkaa mitä tahansa kohtaa sivulla',
        adfsContinueDescription: 'Selain luovuttaa salasanan vasta sitten. Oikotie hoitaa loput.',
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
