// The support pages: language, validation and sending. Finnish is in the
// markup; English is swapped in on request, as on the front page.
(function () {
    var en = {
        helpTitle: 'How can I help?',
        bugTitle: 'Report a problem',
        bugShort: 'Signing in got stuck, or something looks odd.',
        bugLede: 'Say where Oikotie stopped, so it can be fixed.',
        schoolTitle: 'Ask us to add your school',
        schoolShort: 'Your school isn’t on the list, or Oikotie can’t press Sign in there.',
        schoolLede: 'Tell us your school’s name if it isn’t on the list or Oikotie can’t press Sign in there.',
        feedbackTitle: 'Give feedback',
        feedbackShort: 'Praise, complaints and ideas.',
        feedbackLede: 'One tap is enough. You’re welcome to write more.',
        direct: 'Something else? Write to',
        message: 'What happened?',
        messageHint: 'For example: I opened Nova, and Oikotie stopped at choosing the school.',
        services: 'Which service?',
        optional: '(optional)',
        rating: 'How well does Oikotie work for you?',
        rating1: 'Well',
        rating2: 'Most of the time',
        rating3: 'Sometimes',
        rating4: 'Not really',
        school: 'Name of the school',
        town: 'Town',
        browser: 'Browser',
        other: 'Other',
        comment: 'What would you like to say?',
        email: 'Your email address',
        emailHint: 'Only if you’d like a reply.',
        send: 'Send',
        fine: 'The message goes to Oikotie’s maker by email. Don’t include any passwords.',
        fineLink: 'How messages are handled',
        thanksTitle: 'Thank you, your message has been sent.',
        thanksReply: 'The reply will come to the email address you gave.',
        home: 'To the front page',
        links: 'Links',
        support: 'Support',
        privacy: 'Privacy'
    };
    var said = {
        fi: {
            sending: 'Lähetetään…', message: 'Kerro lyhyesti, mitä tapahtui.', school: 'Kirjoita koulun nimi.', rating: 'Valitse yksi vaihtoehto.',
            email: 'Tarkista sähköpostiosoite.',
            failed: 'Viestiä ei saatu lähetettyä. Tekstisi on tallella: yritä hetken päästä uudelleen tai kirjoita osoitteeseen',
            tooMany: 'Viestejä tuli juuri monta. Odota kymmenen minuuttia tai kirjoita osoitteeseen'
        },
        en: {
            sending: 'Sending…', message: 'Say briefly what happened.', school: 'Write the name of the school.', rating: 'Choose one.',
            email: 'Check the email address.',
            failed: 'The message couldn’t be sent. Your text is still here: try again in a moment, or write to',
            tooMany: 'Several messages just came in. Wait ten minutes, or write to'
        }
    };

    var page = document.documentElement.dataset.page;
    var form = document.getElementById('form');
    var send = document.getElementById('send');
    var sendError = document.getElementById('sendError');
    var lang = 'fi';
    var shown = {}; // field or 'send' -> the message on screen, so it follows the language
    var sending = false;
    var opened = performance.now(); // not the clock on the wall, which can change
    var id = null;

    // ---- Language
    var fi = {};
    var nodes = document.querySelectorAll('[data-i18n], [data-i18n-aria]');
    nodes.forEach(function (el) {
        if (el.dataset.i18n) fi[el.dataset.i18n] = el.textContent;
        if (el.dataset.i18nAria) fi[el.dataset.i18nAria] = el.getAttribute('aria-label');
    });
    function paint() {
        var dict = lang === 'en' ? en : fi;
        nodes.forEach(function (el) {
            if (el.dataset.i18n) el.textContent = dict[el.dataset.i18n];
            if (el.dataset.i18nAria) el.setAttribute('aria-label', dict[el.dataset.i18nAria]);
        });
        if (sending) send.textContent = said[lang].sending;
        document.documentElement.lang = lang;
        document.title = page === 'help' ? (lang === 'en' ? 'Oikotie support' : 'Oikotien tuki') : dict[page + 'Title'] + ' – Oikotie';
        document.querySelectorAll('.lang button').forEach(function (b) {
            b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
        });
        Object.keys(shown).forEach(function (name) { showError(name, shown[name]); });
    }
    document.querySelectorAll('.lang button').forEach(function (b) {
        b.addEventListener('click', function () {
            lang = b.dataset.lang;
            try { localStorage.setItem('oikotie-lang', lang); } catch (e) {}
            paint();
        });
    });
    try { if (localStorage.getItem('oikotie-lang') === 'en') lang = 'en'; } catch (e) {}

    // ---- This page's fields only
    form.querySelectorAll('[data-field]').forEach(function (field) {
        if (field.dataset.for.split(' ').indexOf(page) < 0) field.remove();
    });
    if (page === 'school') form.querySelector('[data-optional]').remove();
    var ua = navigator.userAgent;
    var browser = /firefox/i.test(ua) ? 'Firefox' : /edg\//i.test(ua) ? 'Edge' : /chrome/i.test(ua) ? 'Chrome' : '';
    var guess = browser && form.querySelector('[name="browser"][value="' + browser + '"]');
    if (guess) guess.checked = true;

    // ---- Errors
    function showError(name, key) {
        var box = document.getElementById(name + 'Error');
        shown[name] = key;
        (name === 'send' ? box.firstElementChild : box).textContent = said[lang][key];
        box.hidden = false;
        var control = document.getElementById(name);
        if (control && name !== 'send') control.setAttribute('aria-invalid', 'true');
    }
    function clearError(name) {
        if (!shown[name]) return;
        delete shown[name];
        document.getElementById(name + 'Error').hidden = true;
        var control = document.getElementById(name);
        if (control) control.removeAttribute('aria-invalid');
    }
    function refuse(name) {
        showError(name, name);
        form.querySelector('[name="' + name + '"]').focus();
    }
    form.addEventListener('input', function (e) { clearError(e.target.name); });

    // ---- Sending
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (sending) return;
        var values = new FormData(form);
        var needed = { bug: 'message', school: 'school', feedback: 'rating' }[page];
        clearError('send');
        if (!String(values.get(needed) || '').trim()) return refuse(needed);
        clearError(needed);
        var email = form.elements.email;
        if (email.value.trim() && !email.validity.valid) return refuse('email');

        var body = { form: page, services: values.getAll('services') };
        ['message', 'school', 'town', 'browser', 'rating', 'comment', 'email', 'leaveEmpty'].forEach(function (name) {
            if (values.get(name)) body[name] = values.get(name);
        });
        // The same message keeps its id over retries, so it arrives once.
        var fingerprint = JSON.stringify([body.message, body.school, body.town, body.browser, body.rating, body.comment, body.email, body.services]);
        if (!id || id.of !== fingerprint) id = { of: fingerprint, value: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12) };
        body.id = id.value;

        sending = true;
        send.disabled = true;
        paint();
        var gone = new AbortController();
        var timer = setTimeout(function () { gone.abort(); }, 20000);
        // The server takes an answer within two seconds for a bot. A quick
        // person is held back for the rest of it.
        new Promise(function (go) { setTimeout(go, Math.max(0, 2100 - (performance.now() - opened))); }).then(function () {
            body.seconds = Math.round((performance.now() - opened) / 1000);
            return fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: gone.signal });
        })
            .then(function (r) { return r.json(); })
            .catch(function () { return { ok: false }; })
            .then(function (answer) {
                clearTimeout(timer);
                sending = false;
                send.disabled = false;
                paint();
                if (answer.ok) {
                    document.getElementById('ask').hidden = true;
                    document.getElementById('thanksReply').hidden = !body.email;
                    document.getElementById('thanks').hidden = false;
                    window.scrollTo(0, 0);
                    document.querySelector('#thanks h1').focus();
                } else if (answer.error === 'email') refuse('email');
                else showError('send', answer.error === 'tooMany' ? 'tooMany' : 'failed');
            });
    });

    paint();
})();
