// Serves the repo for UI work: the extension pages with dev/shim.js in place of
// the extension APIs, the website, and dev/gallery.html with every surface in
// every state. Usage: npm run preview [-- --port 3123]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const portArg = process.argv.indexOf('--port');
const port = Number(portArg > -1 ? process.argv[portArg + 1] : process.env.PORT || 3123);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain', '.xml': 'application/xml' };

createServer(async (req, res) => {
    try {
        const url = new URL(req.url, 'http://x');
        let path = decodeURIComponent(url.pathname);
        if (path === '/') path = '/dev/gallery.html';
        if (path.startsWith('/site')) path = path.replace(/\/$/, '/index.html');
        const file = normalize(join(root, path));
        if (!file.startsWith(root) || /\/\.(git|scratch)|node_modules/.test(file)) throw Object.assign(new Error('nope'), { code: 'ENOENT' });
        const found = (await stat(file)).isDirectory() ? join(file, 'index.html') : file;
        let body = await readFile(found);
        if (path.startsWith('/ui/') && path.endsWith('.html')) {
            body = Buffer.from(String(body).replace('<head>', '<head>\n    <script src="/dev/shim.js"></script>'));
        }
        res.writeHead(200, { 'content-type': TYPES[extname(found)] || 'application/octet-stream', 'cache-control': 'no-store' });
        res.end(body);
    } catch (e) {
        res.writeHead(e.code === 'ENOENT' ? 404 : 500, { 'content-type': 'text/plain' });
        res.end(e.code === 'ENOENT' ? 'Not found' : String(e));
    }
}).listen(port, '0.0.0.0', () => console.log(`Oikotie preview on http://localhost:${port}/`));
