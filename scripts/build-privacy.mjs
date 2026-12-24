// Writes site/privacy/index.html from PRIVACY.md, the only place the text is
// edited. `--check` fails when the page is out of date (part of npm test).
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const target = new URL('site/privacy/index.html', root);
const markdown = await readFile(new URL('PRIVACY.md', root), 'utf8');

const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const slug = text => text.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/ +/g, '-');
const inline = text => escape(text)
    .replace(/https?:\/\/[^\s<)]*[^\s<).,;:]/g, url => `<a href="${url}">${url}</a>`)
    .replace(/[\w.]+@[\w-]+(?:\.[\w-]+)+/g, mail => `<a href="mailto:${mail}">${mail}</a>`);

const blocks = markdown.trim().split(/\n{2,}/).map(block => {
    const text = block.replace(/\n/g, ' ');
    let match;
    if ((match = text.match(/^# (.+)$/))) return `<h1>${inline(match[1])}</h1>`;
    if ((match = text.match(/^## (.+)$/))) return `<h2 id="${slug(match[1])}">${inline(match[1])}</h2>`;
    if ((match = text.match(/^\*([^*]+)\*$/))) return `<p class="updated">${inline(match[1])}</p>`;
    // Anything else would show up as raw Markdown on the site.
    if (/^[#>|-]|^\d+\. |[*`_]{1,2}\S|\]\(/.test(text)) throw new Error(`build-privacy can't show this yet: ${text.slice(0, 80)}`);
    return `<p>${inline(text)}</p>`;
});

const html = `<!DOCTYPE html>
<!-- Made from PRIVACY.md by scripts/build-privacy.mjs. Edit that file, not this one. -->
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
</head>
<body>
    <div class="wrap nav">
        <a class="lockup" href="/">
            <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#0f2e27"/><path d="M16 7.5A8.5 8.5 0 1 0 24.5 16" fill="none" stroke="#f4f6f3" stroke-width="4" stroke-linecap="round"/><path d="M16 7.5L24.5 16" stroke="#c6f24e" stroke-width="4" stroke-linecap="round"/></svg>
            <span>Oikotie</span>
        </a>
    </div>
    <main class="prose">
        ${blocks.join('\n        ')}
    </main>
    <footer>
        <nav class="wrap" aria-label="Links">
            <a href="/">Oikotie</a>
            <a href="https://github.com/toivokallio/oikotie">GitHub</a>
        </nav>
    </footer>
</body>
</html>
`;

if (process.argv.includes('--check')) {
    const current = await readFile(target, 'utf8').catch(() => '');
    if (current !== html) {
        console.error('site/privacy/index.html is out of date: run npm run build:privacy');
        process.exit(1);
    }
    console.log('privacy page: matches PRIVACY.md');
} else {
    await mkdir(new URL('.', target), { recursive: true });
    await writeFile(target, html);
}
