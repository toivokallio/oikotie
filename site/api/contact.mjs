// Receives the forms on oikotie.app (bug, school request, feedback) and emails
// them to the maker. Nothing is stored and nothing from a message is logged.
//
// Environment: RESEND_API_KEY (sending only), CONTACT_TO (where the mail goes).

const FORMS = {
    bug: { subject: 'Ongelma', required: ['message'], fields: ['message', 'services', 'school', 'browser'] },
    school: { subject: 'Koulutoive', required: ['school'], fields: ['school', 'town'] },
    feedback: { subject: 'Palaute', required: ['rating'], fields: ['rating', 'comment'] }
};
const LABELS = { message: 'Mitä tapahtui', services: 'Palvelu', school: 'Koulu', town: 'Paikkakunta', browser: 'Selain', rating: 'Miten toimii', comment: 'Kommentti' };
const LONG = new Set(['message', 'comment']);
const MAX_BODY = 20_000;
const MIN_SECONDS = 2;
const LIMIT = 15; // a whole school can share one address
const WINDOW_MS = 10 * 60_000;

// Per running copy of the function, so a brake rather than a guarantee.
const recent = new Map();

function overLimit(ip, now) {
    for (const [key, times] of recent) {
        if (times.at(-1) < now - WINDOW_MS) recent.delete(key);
    }
    const times = (recent.get(ip) || []).filter(t => t > now - WINDOW_MS);
    if (times.length >= LIMIT) return true;
    recent.set(ip, [...times, now]);
    return false;
}

function clean(value, long) {
    const text = (Array.isArray(value) ? value.slice(0, 10).map(String).join(', ') : String(value ?? ''))
        .replace(/\r\n?/g, '\n')
        .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ');
    return long ? text.trim().slice(0, 5000) : text.replace(/\s+/g, ' ').trim().slice(0, 200);
}

function sameSite(request) {
    try {
        return new URL(request.headers.get('origin')).host === request.headers.get('host');
    } catch {
        return false;
    }
}

const reply = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const fail = (status, error, field) => reply(status, { ok: false, error, field });

export async function handle(request, { env = process.env, send = fetch, now = Date.now() } = {}) {
    if (request.method !== 'POST') return fail(405, 'method');
    if (!sameSite(request)) return fail(403, 'origin');

    const raw = await request.text();
    if (raw.length > MAX_BODY) return fail(413, 'tooLong');
    let data;
    try {
        data = JSON.parse(raw);
    } catch {
        return fail(400, 'invalid');
    }
    const form = data && Object.hasOwn(FORMS, data.form) ? FORMS[data.form] : null;
    if (!form) return fail(400, 'invalid');

    // A bot fills the hidden field or answers at once. Say it failed instead
    // of pretending it worked: a real person then sees the email address.
    if (data.leaveEmpty || !(Number(data.seconds) >= MIN_SECONDS)) return fail(400, 'blocked');

    const values = {};
    for (const name of form.fields) values[name] = clean(data[name], LONG.has(name));
    for (const name of form.required) {
        if (!values[name]) return fail(400, 'missing', name);
    }
    const email = clean(data.email);
    if (email && !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(email)) return fail(400, 'email', 'email');

    if (!env.RESEND_API_KEY || !env.CONTACT_TO) return fail(503, 'unavailable');
    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
    if (overLimit(ip, now)) return fail(429, 'tooMany');

    const lines = form.fields
        .filter(name => values[name])
        .map(name => `${LABELS[name]}:${LONG.has(name) ? '\n' : ' '}${values[name]}${LONG.has(name) ? '\n' : ''}`);
    lines.push(email ? `Vastausosoite: ${email}` : 'Ei vastausosoitetta.');
    const about = [values.school, values.services, values.rating].filter(Boolean).join(' · ');
    const id = /^[\w-]{8,64}$/.test(data.id || '') ? data.id : crypto.randomUUID();

    try {
        const response = await send('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                authorization: `Bearer ${env.RESEND_API_KEY}`,
                'content-type': 'application/json',
                // A second press after a lost answer doesn't send a second mail.
                'idempotency-key': `oikotie-${id}`
            },
            body: JSON.stringify({
                from: 'Oikotie <lomake@oikotie.app>',
                to: [env.CONTACT_TO],
                subject: `Oikotie: ${form.subject}${about ? ` (${about})` : ''}`.slice(0, 180),
                text: lines.join('\n'),
                ...(email ? { reply_to: email } : {})
            }),
            signal: AbortSignal.timeout(10_000)
        });
        if (response.ok) return reply(200, { ok: true });
        console.error('contact: mail service answered', response.status);
    } catch (error) {
        console.error('contact: mail service unreachable', error.name);
    }
    return fail(502, 'delivery');
}

export default { fetch: request => handle(request) };
