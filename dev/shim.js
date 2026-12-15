// Stand-in for the extension APIs so ui/*.html runs in a plain browser tab
// (npm run preview). Storage lives in localStorage; ?state=<json> seeds it.
(function () {
    'use strict';
    const params = new URLSearchParams(location.search);
    const KEY = 'oikotie-preview-storage';
    // A seeded page keeps its storage in memory, so the gallery's frames
    // don't overwrite each other's state.
    let memory = params.has('state') ? { sync: JSON.parse(params.get('state')), local: {} } : null;
    // Temporary direction switcher (A/B/C). ?look= wins, else the last pick.
    const look = params.get('look') || localStorage.getItem('oikotie-look') || 'a';
    const setLook = () => { document.documentElement.dataset.look = look; };
    if (document.documentElement) setLook(); else document.addEventListener('readystatechange', setLook, { once: true });
    if (window.top === window && !params.has('noswitch') && !window.__oikotieNoSwitch) {
        addEventListener('DOMContentLoaded', () => {
            const bar = document.createElement('div');
            bar.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483647;display:flex;gap:2px;padding:3px;border-radius:10px;background:#141a18;font:500 12px system-ui;box-shadow:0 4px 12px rgba(0,0,0,.25)';
            for (const [id, name] of [['a', 'A Kuusi'], ['b', 'B Paperi'], ['c', 'C Järjestelmä']]) {
                const b = document.createElement('button');
                b.textContent = name;
                b.style.cssText = `border:0;border-radius:7px;padding:6px 10px;cursor:pointer;color:${id === look ? '#141a18' : '#ddd'};background:${id === look ? '#fff' : 'transparent'}`;
                b.onclick = () => { localStorage.setItem('oikotie-look', id); const u = new URL(location.href); u.searchParams.set('look', id); location.href = u.href; };
                bar.append(b);
            }
            document.body.append(bar);
        });
    }
    const load = () => { if (memory) return memory; try { return JSON.parse(localStorage.getItem(KEY)) || { sync: {}, local: {} }; } catch (e) { return { sync: {}, local: {} }; } };
    const save = (all) => { if (memory) memory = all; else localStorage.setItem(KEY, JSON.stringify(all)); };
    const listeners = [];
    const area = (name) => ({
        async get(defaults) {
            const data = load()[name] || {};
            if (defaults == null) return { ...data };
            if (typeof defaults === 'string') return { [defaults]: data[defaults] };
            if (Array.isArray(defaults)) return Object.fromEntries(defaults.map((k) => [k, data[k]]));
            return { ...defaults, ...Object.fromEntries(Object.keys(defaults).filter((k) => k in data).map((k) => [k, data[k]])) };
        },
        async set(values) {
            const all = load();
            all[name] = { ...(all[name] || {}), ...values };
            save(all);
            listeners.forEach((fn) => { try { fn(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { newValue: v }])), name); } catch (e) {} });
        }
    });
    const runtime = {
        lastError: null,
        getURL: (p) => new URL('/' + p.replace(/^\//, ''), location.origin).href,
        getManifest: () => ({ version: '3.1.0', optional_host_permissions: ['https://*/*'] }),
        sendMessage(msg, cb) {
            if (msg?.action === 'getOverlayFont') {
                fetch('/ui/fonts/schibsted-grotesk.woff2').then((r) => r.arrayBuffer()).then((buf) => {
                    let bin = ''; const bytes = new Uint8Array(buf);
                    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
                    cb && cb({ font: btoa(bin) });
                });
                return;
            }
            if (msg?.action === 'openSetupPage') window.open('/ui/setup.html', '_blank'); cb && setTimeout(() => cb({ ok: true }), 0); return Promise.resolve({ ok: true }); },
        openOptionsPage() { window.open('/ui/setup.html', '_blank'); return Promise.resolve(); }
    };
    globalThis.chrome = {
        storage: { sync: area('sync'), local: area('local'), onChanged: { addListener: (fn) => listeners.push(fn), removeListener() {} } },
        runtime,
        permissions: { request: async () => true, contains: async () => true },
        tabs: { create: async ({ url }) => window.open(url, '_blank'), query: async () => [] }
    };
})();
