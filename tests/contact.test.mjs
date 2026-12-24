// The contact function: what it sends, and what it refuses.
import assert from 'node:assert/strict';
import { handle } from '../site/api/contact.mjs';

const env = { RESEND_API_KEY: 'k', CONTACT_TO: 'maker@example.com' };
let ip = 0;
async function post(body, { origin = 'https://oikotie.app', status = 200, from = `10.0.0.${++ip}`, using = env, method = 'POST' } = {}) {
    const sent = [];
    const request = new Request('https://oikotie.app/api/contact', {
        method,
        headers: { host: 'oikotie.app', 'x-forwarded-for': from, ...(origin ? { origin } : {}) },
        body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined
    });
    const response = await handle(request, { env: using, send: async (url, init) => { sent.push({ url, ...init, mail: JSON.parse(init.body) }); return new Response('{}', { status }); } });
    return { status: response.status, body: await response.json(), sent };
}
const bug = { form: 'bug', seconds: 9, id: 'abcdefgh-1', message: 'Nova jäi\njumiin', services: ['Nova'], school: 'Esimerkkilukio', browser: 'Chrome', email: 'a@example.com' };

let r = await post(bug);
assert.equal(r.status, 200);
assert.equal(r.sent[0].url, 'https://api.resend.com/emails');
assert.deepEqual(r.sent[0].mail.to, ['maker@example.com']);
assert.equal(r.sent[0].mail.reply_to, 'a@example.com');
assert.match(r.sent[0].mail.subject, /Ongelma \(Esimerkkilukio · Nova\)/);
assert.match(r.sent[0].mail.text, /Nova jäi\njumiin/);
assert.equal(r.sent[0].headers['idempotency-key'], 'oikotie-abcdefgh-1');

r = await post({ form: 'school', seconds: 9, school: 'Koulu\r\nBcc: x@example.com' });
assert.equal(r.status, 200);
assert.ok(!r.sent[0].mail.subject.includes('\n'));
assert.ok(!('reply_to' in r.sent[0].mail));
assert.equal((await post({ form: 'feedback', seconds: 3, rating: 'Hyvin' })).status, 200);

const refused = [
    [{ ...bug, message: '  ' }, {}, 400, 'missing'],
    [{ ...bug, email: 'nope' }, {}, 400, 'email'],
    [{ ...bug, email: 'a@b.fi, c@d.fi' }, {}, 400, 'email'],
    [{ ...bug, leaveEmpty: 'x' }, {}, 400, 'blocked'],
    [{ ...bug, seconds: 0 }, {}, 400, 'blocked'],
    [{ ...bug, seconds: undefined }, {}, 400, 'blocked'],
    [{ ...bug, form: 'constructor' }, {}, 400, 'invalid'],
    ['{', {}, 400, 'invalid'],
    ['null', {}, 400, 'invalid'],
    ['x'.repeat(20_001), {}, 413, 'tooLong'],
    [bug, { origin: 'https://evil.example' }, 403, 'origin'],
    [bug, { origin: null }, 403, 'origin'],
    [bug, { method: 'GET' }, 405, 'method'],
    [bug, { using: {} }, 503, 'unavailable']
];
for (const [body, options, status, error] of refused) {
    r = await post(body, options);
    assert.deepEqual([r.status, r.body.error, r.sent.length], [status, error, 0]);
}
const logged = console.error;
const log = [];
console.error = (...args) => log.push(args.join(' '));
r = await post(bug, { status: 500 });
console.error = logged;
assert.equal(r.body.error, 'delivery');
assert.ok(!log.join().includes('jumiin') && !log.join().includes('example.com'), 'a message leaked into the log');

for (let i = 0; i < 15; i++) assert.equal((await post(bug, { from: '1.1.1.1' })).status, 200);
assert.equal((await post(bug, { from: '1.1.1.1' })).body.error, 'tooMany');
console.log('contact: all passed');
