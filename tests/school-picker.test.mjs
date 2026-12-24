// The school the user saved must be the one Oikotie clicks in MPASSid's picker.
// Replays the pick for every school in the bundled list, with the picker's own
// labels and search (https://mpass-proxy.csc.fi/api/js/app.js), using the real
// functions from ui/setup.js and scripts/mpass-content.js.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

// Functions by name, cut out of a script that otherwise needs a browser.
function functionsFrom(file, names) {
    const source = read(file);
    const code = names.map((name) => {
        const match = source.match(new RegExp(`^( *)(?:async )?function ${name}\\([\\s\\S]*?\\n\\1}`, 'm'));
        assert.ok(match, `${name} not found in ${file}`);
        return match[0];
    });
    return new Function(`${code.join('\n')}\nreturn { ${names.join(', ')} };`)();
}

const { buildSchools } = functionsFrom('ui/setup.js', ['normalizeSchoolSearchValue', 'buildSchools']);
const { schoolMatchRank } = functionsFrom('scripts/mpass-content.js', ['schoolMatchRank', 'isOneBracketedPart']);

// What the picker lists: each group, then its schools as "Name (Town)".
function pickerItems(groups) {
    return groups.flatMap((group) => [
        { label: group.name, id: group.id, school: group.name },
        ...group.schools.map(({ school }) => ({ label: `${school} (${group.title})`, id: group.id, school }))
    ]);
}

function search(items, typed) {
    const query = typed.toLowerCase();
    const byWord = items.filter((item) =>
        item.label.split('(').join(' ').split(' ').some((word) => word.toLowerCase().startsWith(query)));
    return byWord.length ? byWord : items.filter((item) => item.label.toLowerCase().includes(query));
}

function pick(items, saved) {
    const ranked = search(items, saved).map((item) => ({ ...item, rank: schoolMatchRank(item.label, saved) }));
    const top = Math.max(0, ...ranked.map((item) => item.rank));
    return top ? ranked.filter((item) => item.rank === top) : [];
}

const groups = JSON.parse(read('mpassid_response.json')).lista;
const items = pickerItems(groups);
const schools = buildSchools(groups);
assert.ok(schools.length > 2000);

const problems = [];
for (const { label, name, title, isGroup } of schools) {
    const picked = pick(items, label);
    const ids = new Set(picked.map((item) => item.id));
    const right = groups.filter((group) => (isGroup ? group.name.trim() === name
        : group.title === title && group.schools.some(({ school }) => school.trim() === name))).map((group) => group.id);
    // Several municipalities have two sign-ins under one name. Those are left to the user.
    if (ids.size > 1 && isGroup) continue;
    if (ids.size !== 1 || !right.includes([...ids][0])) problems.push(`${label} -> ${picked.map((i) => i.label).join(' / ') || 'nothing'}`);
}
assert.deepEqual(problems, [], 'every school leads to its own login page');
console.log(`PASS  all ${schools.length} schools lead to their own login page`);

const labels = pick(items, 'Salon lukio').map((item) => item.label);
assert.deepEqual(labels, ['Salon lukio (Salo)']);
assert.equal(schoolMatchRank('Oulunsalon lukio (Oulu)', 'Salon lukio'), 0);
assert.equal(schoolMatchRank('Tapiolan lukio', 'Etelä-Tapiolan lukio'), 0);
assert.equal(schoolMatchRank('Kaustisen keskuskoulu (1.-6.) (Kaustinen)', 'Kaustisen keskuskoulu'), 0);
assert.equal(schoolMatchRank('Anything', ''), 0);
console.log('PASS  a school whose name is inside another one is not mixed up with it');

// Two schools' names differ only by a double space, and saved names keep it.
assert.deepEqual(pick(items, 'Herralan  koulu').map((item) => item.label), ['Herralan  koulu (Hollola)']);
assert.ok(schoolMatchRank('Nummen yhtenäiskoulu', 'Nummen yhtenäiskoulu') > schoolMatchRank('Nummen Yhtenäiskoulu', 'Nummen yhtenäiskoulu'));
assert.ok(!/searchTerm = .*replace/.test(read('scripts/mpass-content.js')), 'the name is typed as the picker writes it');

assert.ok(pick(items, 'Auroran koulu').length > 1);
assert.deepEqual(pick(items, 'Auroran koulu (Ulvila)').map((item) => item.label), ['Auroran koulu (Ulvila)']);
assert.ok(!schools.some(({ label }) => label === 'Auroran koulu'));
assert.ok(schools.some(({ label }) => label === 'Otaniemen lukio'), 'a name only one town has stays plain');
console.log('PASS  same-named schools are told apart by their town');
