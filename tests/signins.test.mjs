// The on-device sign-in count kept by background.js.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const local = {};
let onMessage;
let now = 1_000_000_000;
const event = { addListener() {} };
const tick = () => new Promise((resolve) => setTimeout(resolve, 1));
vm.runInNewContext(await readFile(new URL('../background.js', import.meta.url), 'utf8'), {
    console, setTimeout,
    Date: { now: () => now },
    chrome: {
        storage: {
            local: {
                get: async (defaults) => { await tick(); return structuredClone({ ...defaults, ...local }); },
                set: async (values) => { await tick(); Object.assign(local, structuredClone(values)); }
            },
            onChanged: event
        },
        permissions: { onAdded: event, onRemoved: event },
        runtime: { onInstalled: event, onStartup: event, onMessage: { addListener: (fn) => { onMessage = fn; } } }
    }
});
const count = (serviceId) => new Promise((resolve) => onMessage({ action: 'countSignIn', serviceId }, {}, resolve));

await count('nova');
assert.equal(local.signIns.count, 1);
now += 60_000;
await count('nova');
assert.equal(local.signIns.count, 1, 'a retry within two minutes is the same sign-in');
now += 3 * 60_000;
await Promise.all([count('nova'), count('kampus'), count('studeo')]);
assert.equal(local.signIns.count, 4, 'three tabs at once all count');
assert.deepEqual(Object.keys(local.signIns).sort(), ['count', 'last']);
console.log('sign-in count: all passed');
