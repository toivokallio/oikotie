// Writes site/privacy/index.html from PRIVACY.md and PRIVACY.fi.md, the only
// places the text is edited: change both. `--check` fails when the page is out of date (part of npm test).
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const target = new URL('site/privacy/index.html', root);

const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const slug = text => text.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/ +/g, '-');
const inline = text => escape(text)
    .replace(/https?:\/\/[^\s<)]*[^\s<).,;:]/g, url => `<a href="${url}">${url.replace(/([^/:])\//g, '$1/<wbr>')}</a>`)
    .replace(/[\w.]+@[\w-]+(?:\.[\w-]+)+/g, mail => `<a href="mailto:${mail}">${mail}</a>`);

const read = async file => (await readFile(new URL(file, root), 'utf8')).trim();
const toHtml = (markdown, headingId) => markdown.split(/\n{2,}/).map(block => {
    const text = block.replace(/\n/g, ' ');
    let match;
    if ((match = text.match(/^# (.+)$/))) return `<h1>${inline(match[1])}</h1>`;
    if ((match = text.match(/^## (.+)$/))) return `<h2 id="${headingId(match[1])}">${inline(match[1])}</h2>`;
    if ((match = text.match(/^\*([^*]+)\*$/))) return `<p class="updated">${inline(match[1])}</p>`;
    // Anything else would show up as raw Markdown on the site.
    if (/^[#>|-]|^\d+\. |[*`_]{1,2}\S|\]\(/.test(text)) throw new Error(`build-privacy can't show this yet: ${text.slice(0, 80)}`);
    return `<p>${inline(text)}</p>`;
}).join('\n            ');

const en = await read('PRIVACY.md');
const fi = await read('PRIVACY.fi.md');
// The Finnish headings borrow the English ids, so one link finds both.
const ids = [...en.matchAll(/^## (.+)$/gm)].map(match => slug(match[1]));
const count = text => text.split(/\n{2,}/).length;
if (count(en) !== count(fi)) throw new Error('PRIVACY.md and PRIVACY.fi.md have a different number of paragraphs');
let heading = 0;
const english = toHtml(en, slug);
const finnish = toHtml(fi, () => `fi-${ids[heading++]}`);

const html = `<!DOCTYPE html>
<!-- Made from PRIVACY.md and PRIVACY.fi.md by scripts/build-privacy.mjs. Edit those, not this one. -->
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Privacy policy – Oikotie</title>
    <meta name="description" content="What the Oikotie browser extension does with data.">
    <link rel="canonical" href="https://oikotie.app/privacy">
    <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#121413" media="(prefers-color-scheme: dark)">
    <link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
    <link rel="icon" href="/assets/icon-32.png" sizes="32x32" type="image/png">
    <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
    <link rel="preload" href="/fonts/schibsted-grotesk.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="/page.css">
    <script>
        // Finnish for those coming from the site and for Finnish browsers. The
        // store reviewers open this address directly and get English.
        (function () {
            var saved = null;
            try { saved = localStorage.getItem('oikotie-lang'); } catch (e) {}
            var fromSite = document.referrer.indexOf(location.origin + '/') === 0;
            document.documentElement.lang = saved === 'en' || saved === 'fi' ? saved : fromSite || /^fi\\b/i.test(navigator.language) ? 'fi' : 'en';
        })();
    </script>
</head>
<body>
    <div class="wrap nav">
        <a class="lockup" href="/">
            <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#0f2e27"/><path d="M16 7.5A8.5 8.5 0 1 0 24.5 16" fill="none" stroke="#f4f6f3" stroke-width="4" stroke-linecap="round"/><path d="M16 7.5L24.5 16" stroke="#c6f24e" stroke-width="4" stroke-linecap="round"/></svg>
            <span>Oikotie</span>
        </a>
        <div class="lang" role="group" aria-label="Kieli / Language">
            <button type="button" data-lang="fi" aria-pressed="false">FI</button>
            <button type="button" data-lang="en" aria-pressed="true">EN</button>
        </div>
    </div>
    <main class="prose">
        <div data-in="en">
            ${english}
        </div>
        <div data-in="fi" lang="fi">
            ${finnish}
        </div>
    </main>
    <footer>
        <nav class="wrap" aria-label="Links">
            <a href="/tuki"><span data-in="en">Support</span><span data-in="fi">Tuki</span></a>
            <a href="https://github.com/toivokallio/oikotie">GitHub</a>
        </nav>
    </footer>
    <script>
        (function () {
            var html = document.documentElement;
            function show(lang) {
                html.lang = lang;
                document.title = lang === 'fi' ? 'Tietosuoja – Oikotie' : 'Privacy policy – Oikotie';
                document.querySelectorAll('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === lang)); });
            }
            document.querySelectorAll('.lang button').forEach(function (b) {
                b.addEventListener('click', function () {
                    show(b.dataset.lang);
                    try { localStorage.setItem('oikotie-lang', b.dataset.lang); } catch (e) {}
                });
            });
            show(html.lang);
            var part = html.lang === 'fi' && location.hash && document.getElementById('fi-' + location.hash.slice(1));
            if (part) part.scrollIntoView();
        })();
    </script>
</body>
</html>
`;

if (process.argv.includes('--check')) {
    const current = await readFile(target, 'utf8').catch(() => '');
    if (current !== html) {
        console.error('site/privacy/index.html is out of date: run npm run build:privacy');
        process.exit(1);
    }
    console.log('privacy page: matches PRIVACY.md and PRIVACY.fi.md');
} else {
    await mkdir(new URL('.', target), { recursive: true });
    await writeFile(target, html);
}
