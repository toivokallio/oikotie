// Release the version in manifests/base.json to the Chrome Web Store and
// Firefox Add-ons. See docs/RELEASING.md.
//
//   npm run release                 check everything, upload nothing
//   npm run release -- --publish    the same, then submit to both stores
//   npm run release -- --status     what each store has right now
//
//   --only chrome|firefox   one store
//   --images                also replace the screenshots on Firefox Add-ons
//   --listing               also update the whole Firefox page: short and long
//                           description and icon (screenshots stay)
//   --skip-tests            only when this exact commit has just passed them
//
// Keys come from the environment or from the file named by OIKOTIE_KEYS
// (KEY=value lines): CWS_PUBLISHER_ID, CWS_SERVICE_ACCOUNT_JSON, AMO_API_KEY,
// AMO_API_SECRET. A version already submitted to a store is skipped, so after
// a failure halfway it is safe to run the same command again.
import { spawn, spawnSync } from 'node:child_process';
import { createHmac, createSign, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const CHROME_ID = 'jnlidjmljocgjaapbnmfjbkcmghmogkd';
const AMO = 'https://addons.mozilla.org/api/v5/addons/addon/oikotie/';
const CWS = 'https://chromewebstore.googleapis.com';

const SUMMARY = {
    fi: 'Painaa Kampuksen, Novan ja Studeon kirjautumisnapit puolestasi.',
    en: 'Presses the Kampus, Nova and Studeo sign-in buttons for you.'
};

const args = process.argv.slice(2);
const known = ['--publish', '--status', '--only', '--images', '--listing', '--skip-tests'];
const has = (flag) => args.includes(flag);
const only = has('--only') ? args[args.indexOf('--only') + 1] : null;
const unknown = args.filter((a, i) => !known.includes(a) && args[i - 1] !== '--only');
if (unknown.length || (has('--only') && !['chrome', 'firefox'].includes(only))) {
    fail(`Unknown option: ${unknown.join(' ') || '--only needs chrome or firefox'}`);
}
const toChrome = only !== 'firefox';
const toFirefox = only !== 'chrome';

const version = JSON.parse(readFileSync(join(root, 'manifests/base.json'), 'utf8')).version;
const env = loadKeys();

function fail(message) {
    console.error(`\nStopped: ${message}`);
    process.exit(1);
}

function loadKeys() {
    const keys = { ...process.env };
    const file = process.env.OIKOTIE_KEYS;
    if (file) {
        if (!existsSync(file)) fail(`OIKOTIE_KEYS points at a file that isn't there: ${file}`);
        for (const line of readFileSync(file, 'utf8').split('\n')) {
            const at = line.indexOf('=');
            if (at < 1 || line.startsWith('#')) continue;
            keys[line.slice(0, at).trim()] = line.slice(at + 1).trim().replace(/^(['"])([\s\S]*)\1$/, '$2');
        }
    }
    return keys;
}

const missing = (names) => names.filter((name) => !env[name]);
const chromeMissing = missing(['CWS_PUBLISHER_ID', 'CWS_SERVICE_ACCOUNT_JSON']);
const firefoxMissing = missing(['AMO_API_KEY', 'AMO_API_SECRET']);

function git(...a) {
    const r = spawnSync('git', a, { cwd: root, encoding: 'utf8' });
    if (r.status !== 0) fail(`git ${a[0]} failed: ${r.stderr.trim()}`);
    return r.stdout.trim();
}

// Runs a command, keeps its output, and shows it only if it fails.
function run(label, command, commandArgs, extraEnv = {}) {
    return new Promise((done) => {
        const child = spawn(command, commandArgs, { cwd: root, env: { ...process.env, ...extraEnv } });
        let out = '';
        child.stdout.on('data', (d) => { out += d; });
        child.stderr.on('data', (d) => { out += d; });
        child.on('error', (e) => done({ label, ok: false, out: String(e) }));
        child.on('close', (code) => {
            console.log(`  ${code === 0 ? 'ok    ' : 'FAILED'}  ${label}`);
            done({ label, ok: code === 0, out });
        });
    });
}

async function must(jobs) {
    const bad = (await Promise.all(jobs)).filter((r) => !r.ok);
    if (!bad.length) return;
    for (const r of bad) console.error(`\n--- ${r.label}\n${r.out.trim().split('\n').slice(-40).join('\n')}`);
    fail(bad.map((r) => r.label).join(', '));
}

async function request(url, { what, allow = [], ...options }) {
    const res = await fetch(url, options);
    const text = await res.text();
    let body = {};
    try { body = text ? JSON.parse(text) : {}; } catch (e) { body = { raw: text.slice(0, 500) }; }
    if (!res.ok && !allow.includes(res.status)) fail(`${what}: HTTP ${res.status}\n${JSON.stringify(body, null, 2)}`);
    return { status: res.status, body };
}

// --- Chrome Web Store (API v2, service account) ----------------------------

const b64 = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');
let chromeToken;

async function chrome(method, path, { what, body, upload = false } = {}) {
    if (!chromeToken) {
        let account;
        try { account = JSON.parse(env.CWS_SERVICE_ACCOUNT_JSON); } catch (e) { fail('CWS_SERVICE_ACCOUNT_JSON is not valid JSON. Paste the whole key file.'); }
        const now = Math.floor(Date.now() / 1000);
        const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
            iss: account.client_email, scope: 'https://www.googleapis.com/auth/chromewebstore',
            aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600
        })}`;
        const assertion = `${unsigned}.${createSign('RSA-SHA256').update(unsigned).sign(account.private_key, 'base64url')}`;
        const { body: token } = await request('https://oauth2.googleapis.com/token', {
            what: 'Google sign-in', method: 'POST',
            body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion })
        });
        chromeToken = token.access_token;
    }
    const item = `publishers/${env.CWS_PUBLISHER_ID}/items/${CHROME_ID}`;
    const { body: reply } = await request(`${CWS}${upload ? '/upload' : ''}/v2/${item}:${path}`, {
        what: what || `Chrome Web Store ${path}`, method, body, headers: { authorization: `Bearer ${chromeToken}` }
    });
    return reply;
}

const versionsOf = (revision) => (revision?.distributionChannels || []).map((c) => c.crxVersion);
const describe = (revision) => revision ? `${versionsOf(revision).join(', ') || '?'} (${revision.state})` : 'none';

async function releaseChrome() {
    const before = await chrome('GET', 'fetchStatus');
    if ([...versionsOf(before.publishedItemRevisionStatus), ...versionsOf(before.submittedItemRevisionStatus)].includes(version)) {
        console.log(`  Chrome: ${version} is already there, skipped`);
        return;
    }
    const zip = readFileSync(join(root, `dist/releases/oikotie-chrome-v${version}.zip`));
    let state = (await chrome('POST', 'upload', { upload: true, body: zip })).uploadState;
    for (let i = 0; i < 60 && state === 'IN_PROGRESS'; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        state = (await chrome('GET', 'fetchStatus')).lastAsyncUploadState;
    }
    if (state !== 'SUCCEEDED') fail(`Chrome didn't accept the upload (${state}). Nothing was published there.`);
    const result = await chrome('POST', 'publish');
    console.log(`  Chrome: ${version} submitted (${result.state})`);
    for (const w of result.warningInfo?.warnings || []) console.log(`    warning: ${w.description || w.reason}`);
}

// --- Firefox Add-ons -------------------------------------------------------

function amoAuth() {
    const now = Math.floor(Date.now() / 1000);
    const unsigned = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ iss: env.AMO_API_KEY, jti: randomUUID(), iat: now, exp: now + 240 })}`;
    return `JWT ${unsigned}.${createHmac('sha256', env.AMO_API_SECRET).update(unsigned).digest('base64url')}`;
}

const amo = (path, options = {}) => request(AMO + path, { what: `Firefox Add-ons ${path || 'listing'}`, ...options, headers: { ...options.headers, authorization: amoAuth() } });

async function releaseFirefox(notes) {
    const { status } = await amo(`versions/v${version}/`, { allow: [404] });
    if (status === 200) {
        console.log(`  Firefox: ${version} is already there, skipped`);
    } else {
        const metadata = join(root, 'dist/amo-metadata.json');
        writeFileSync(metadata, JSON.stringify({ version: {
            release_notes: { 'en-US': notes.en, fi: notes.fi },
            approval_notes: 'Open source at https://github.com/toivokallio/oikotie, not minified. The extension clicks through three Finnish school-platform login flows; it never stores or transmits credentials (it only checks that the browser has filled in the fields) and makes no network requests. No test account is needed up to the password prompt: choose a school in settings, then open nova.otava.fi.'
        } }));
        await must([run(`Firefox: ${version} submitted`, 'npx', ['web-ext', 'sign', '--channel', 'listed', '--source-dir', 'dist/firefox',
            '--artifacts-dir', 'dist/releases', '--amo-metadata', metadata, '--approval-timeout', '0', '--no-input'],
        { WEB_EXT_API_KEY: env.AMO_API_KEY, WEB_EXT_API_SECRET: env.AMO_API_SECRET })]);
    }
    if (has('--listing')) await updateFirefoxListing();
    if (has('--images')) await replaceFirefoxImages();
}

// Chrome has no API for its page; docs/store/ holds the same texts to paste.
async function updateFirefoxListing() {
    const text = (lang) => readFileSync(join(root, `docs/store/description.${lang}.txt`), 'utf8').trim();
    // Finnish can only be the default once these have a Finnish value too: the
    // ones already on the page serve both languages.
    const page = (await amo('')).body;
    const contact = {};
    for (const field of ['support_email', 'support_url', 'homepage']) {
        const now = page[field]?.url ?? page[field];
        const value = now?.fi || now?.['en-US'];
        // Null clears an empty leftover, which counts as English text without a Finnish one.
        contact[field] = value ? { fi: value, 'en-US': now['en-US'] || value } : { 'en-US': null };
    }
    await amo('', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
        ...contact,
        // Most users are Finnish: anyone whose browser isn't in English or
        // Finnish gets the Finnish page too.
        default_locale: 'fi',
        name: { fi: 'Oikotie', 'en-US': 'Oikotie' },
        summary: { fi: SUMMARY.fi, 'en-US': SUMMARY.en },
        description: { fi: text('fi'), 'en-US': text('en') }
    }) });
    const form = new FormData();
    form.set('icon', new File([readFileSync(join(root, 'ui/icons/icon128.png'))], 'icon128.png', { type: 'image/png' }));
    await amo('', { method: 'PATCH', body: form });
    console.log('  Firefox: descriptions and icon updated');
}

const IMAGES = ['00-listing'].map((name) => join(root, `dist/store/fi/${name}-2400x1500.png`));

// The new ones go up before the old ones come down, so the listing is never
// without a picture.
async function replaceFirefoxImages() {
    const old = (await amo('')).body.previews;
    for (const [i, file] of IMAGES.entries()) {
        const form = new FormData();
        form.set('image', new File([readFileSync(file)], file.split('/').pop(), { type: 'image/png' }));
        form.set('position', String(i));
        await amo('previews/', { method: 'POST', body: form });
    }
    for (const { id } of old) await amo(`previews/${id}/`, { method: 'DELETE' });
    console.log(`  Firefox: ${IMAGES.length} new screenshots, ${old.length} old removed`);
}

// ---------------------------------------------------------------------------

async function status() {
    if (toChrome) {
        if (chromeMissing.length) console.log(`  Chrome: no key (${chromeMissing.join(', ')})`);
        else {
            const s = await chrome('GET', 'fetchStatus');
            console.log(`  Chrome: live ${describe(s.publishedItemRevisionStatus)}, submitted ${describe(s.submittedItemRevisionStatus)}${s.warned ? ', HAS A WARNING' : ''}${s.takenDown ? ', TAKEN DOWN' : ''}`);
        }
    }
    if (toFirefox) {
        const { body } = await request(AMO, { what: 'Firefox Add-ons listing' });
        console.log(`  Firefox: live ${body.current_version.version}`);
        if (!firefoxMissing.length) {
            const { status: code, body: v } = await amo(`versions/v${version}/`, { allow: [404] });
            console.log(`  Firefox: ${version} ${code === 404 ? 'not submitted' : v.file.status}`);
        }
    }
}

if (has('--status')) {
    await status();
    process.exit(0);
}

console.log(`Oikotie ${version}\n\nChecks`);
const notes = JSON.parse(readFileSync(join(root, 'docs/release-notes.json'), 'utf8'))[version];
if (!notes?.en || !notes?.fi) fail(`docs/release-notes.json has no English and Finnish notes for ${version}`);
if (has('--publish')) {
    if (toChrome && chromeMissing.length) fail(`missing for Chrome: ${chromeMissing.join(', ')}`);
    if (toFirefox && firefoxMissing.length) fail(`missing for Firefox: ${firefoxMissing.join(', ')}`);
    if (git('status', '--porcelain')) fail('there are uncommitted changes');
    git('fetch', '-q', 'origin', 'main');
    if (git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')) fail('this is not the commit on GitHub main; merge first');
}
if (has('--images')) {
    const gone = IMAGES.filter((file) => !existsSync(file));
    if (gone.length) fail('the store images are missing; run npm run build:store');
}

await must([run('build', process.execPath, ['scripts/build-variants.mjs'])]);
await must([
    run('packages', process.execPath, ['scripts/package-variants.mjs']),
    run('Firefox lint', 'npx', ['web-ext', 'lint', '--source-dir', 'dist/firefox']),
    ...(has('--skip-tests') ? [] : ['gating', 'service-options', 'guard', 'login-flows'].map((t) => run(`tests: ${t}`, process.execPath, [`tests/${t}.test.mjs`])))
]);

if (!has('--publish')) {
    console.log('\nStores');
    await status();
    console.log(`\nReady. Packages are in dist/releases/. Nothing was uploaded; add --publish to submit ${version}.`);
    process.exit(0);
}

console.log('\nSubmitting');
if (toChrome) await releaseChrome();
if (toFirefox) await releaseFirefox(notes);
console.log('\nDone. The stores review it before it goes live; see how far it is with: npm run release -- --status');
