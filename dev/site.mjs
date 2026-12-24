// Serves site/ at the root as Vercel does, redirects and the contact function
// included. Mail is never sent: messages are printed here instead, and a
// message containing "FAIL" pretends the mail service is down.
// Usage: node dev/site.mjs [--port 3124]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from '../site/api/contact.mjs';

const root = resolve(fileURLToPath(new URL('../site', import.meta.url)));
const portArg = process.argv.indexOf('--port');
const port = Number(portArg > -1 ? process.argv[portArg + 1] : 3124);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain', '.xml': 'application/xml' };
const config = JSON.parse(await readFile(join(root, 'vercel.json')));
const { rewrites } = config;
// The real forms, even while the live site sends them to Google Forms (docs/forms-go-live.md).
const redirects = config.redirects.filter(r => !r.destination.startsWith('https://forms.gle/'));

async function pretendMail(_url, { body }) {
    const mail = JSON.parse(body);
    console.log(`\n--- ${mail.subject}\n${mail.text}\nreply_to: ${mail.reply_to || '-'}`);
    return new Response('{}', { status: mail.text.includes('FAIL') ? 500 : 200 });
}

createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname === '/api/contact') {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const request = new Request('http://x' + req.url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
        const answer = await handle(request, { env: { RESEND_API_KEY: 'preview', CONTACT_TO: 'preview@example.com' }, send: pretendMail });
        res.writeHead(answer.status, Object.fromEntries(answer.headers));
        return res.end(await answer.text());
    }
    const redirect = redirects.find(r => r.source === pathname);
    if (redirect) return res.writeHead(307, { location: redirect.destination }).end();
    try {
        let file = normalize(join(root, decodeURIComponent(rewrites.find(r => r.source === pathname)?.destination || pathname)));
        if (!file.startsWith(root) || file.startsWith(join(root, 'api'))) throw new Error('outside');
        if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
        res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
        res.end(await readFile(file));
    } catch {
        res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    }
}).listen(port, '0.0.0.0', () => console.log(`oikotie.app preview on http://localhost:${port}/`));
