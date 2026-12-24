// The on-device sign-in count kept by background.js.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const local = {};
let onMessage;
let now = new Date(2027, 0, 12, 8, 5).getTime();
const event = { addListener() {} };
const tick = () => new Promise((resolve) => setTimeout(resolve, 1));
vm.runInNewContext(await readFile(new URL('../background.js', import.meta.url), 'utf8'), {
    console, setTimeout,
    Date: class extends Date { static now() { return now; } },
    chrome: {
        storage: {
            sync: { get: async (defaults) => defaults },
            local: {
                get: async (defaults) => { await tick(); return structuredClone({ ...defaults, ...local }); },
                set: async (values) => { await tick(); Object.assign(local, structuredClone(values)); }
            },
            onChanged: event
        },
        permissions: { onAdded: event, onRemoved: event, contains: async () => true },
        action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {} },
        runtime: { getManifest: () => ({}), onInstalled: event, onStartup: event, onMessage: { addListener: (fn) => { onMessage = fn; } } }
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
assert.deepEqual(local.signIns.log, { '2027-01-12T08': { nova: 2, kampus: 1, studeo: 1 } });
now = new Date(2027, 10, 30, 23, 59).getTime();
await count('nova');
assert.equal(Object.keys(local.signIns.log).length, 2, 'the whole year is there for Wrapped');
now = new Date(2028, 2, 1, 9).getTime();
await count('nova');
assert.deepEqual(Object.keys(local.signIns.log), ['2027-11-30T23', '2028-03-01T09'], 'old hours are dropped');
assert.equal(local.signIns.count, 6, 'the total is kept');
now = new Date(2028, 2, 1, 8).getTime();
await count('nova');
assert.equal(local.signIns.count, 7, 'a clock set back does not stop the count');
for (const broken of [null, {}, { count: 7 }, { count: 7, last: null, log: null }]) {
    local.signIns = broken;
    await count('kampus');
    assert.equal(local.signIns.count, (broken?.count || 0) + 1, 'damaged data does not stop the count');
}
console.log('sign-in count: all passed');
