// Stand-in for the extension APIs so ui/*.html runs in a plain browser tab
// (npm run preview). Storage lives in localStorage; ?state=<json> seeds it.
(function () {
    'use strict';
    const params = new URLSearchParams(location.search);
    const KEY = 'oikotie-preview-storage';
    // A seeded page keeps its storage in memory, so the gallery's frames
    // don't overwrite each other's state.
    let memory = params.has('state') ? { sync: JSON.parse(params.get('state')), local: JSON.parse(params.get('local') || '{}') } : null;
    const load = () => { if (memory) return memory; try { return JSON.parse(localStorage.getItem(KEY)) || { sync: {}, local: {} }; } catch (e) { return { sync: {}, local: {} }; } };
    const save = (all) => { if (memory) memory = all; else localStorage.setItem(KEY, JSON.stringify(all)); };
    // ?now=2027-12-01T09:00 (or `now` in the storage) pretends it is that moment.
    const pretend = params.get('now') || load().now;
    if (pretend) {
        const Real = Date;
        const shift = new Real(pretend) - Real.now();
        globalThis.Date = class extends Real {
            constructor(...args) { if (args.length) super(...args); else super(Real.now() + shift); }
            static now() { return Real.now() + shift; }
        };
    }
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
        getURL: (p) => new URL('/' + p.replace(/^\//, ''), document.baseURI).href,
        getManifest: () => ({ version: '3.6', host_permissions: ['https://nova.otava.fi/*'], optional_host_permissions: ['https://*/adfs/ls/*'] }),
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
        permissions: {
            request: async () => { const s = load(); s.sync.noAccess = false; save(s); return true; },
            // state.noAccess: the browser keeps Oikotie off the login sites
            contains: async ({ origins }) => origins.every((o) => o.includes('/adfs/')) ? Boolean(load().sync.adfsDomain) : !load().sync.noAccess
        },
        tabs: { create: async ({ url }) => window.open(url, '_blank'), query: async () => [] }
    };
})();
