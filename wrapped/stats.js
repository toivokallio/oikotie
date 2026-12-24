// Turns the local sign-in log ('2027-01-12T08': { nova: 1 }) into everything
// Wrapped shows. No network and no AI: the same log always gives the same
// Wrapped, and two different logs almost never do.
export const SERVICES = { kampus: 'Kampus', nova: 'Nova', studeo: 'Studeo' };
export const MONTHS = ['tammi', 'helmi', 'maalis', 'huhti', 'touko', 'kesä', 'heinä', 'elo', 'syys', 'loka', 'marras', 'joulu'].map(m => `${m}kuu`);
export const SECONDS_PER_SIGN_IN = 10;

const sum = list => list.reduce((a, b) => a + b, 0);
const share = (n, total) => (total ? n / total : 0);
export const percent = x => `${Math.round(x * 100)} %`;
export const times = n => (n === 1 ? '1 kirjautuminen' : `${n} kirjautumista`);

function hash(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
}

export function random(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Weeks since 1 January, counted in calendar days: with summer time a week is
// not always 168 hours.
export const weekOf = (date, year) => Math.floor(Math.round((date - new Date(year, 0, 1, 12)) / 864e5) / 7);

export function summarise(log, year) {
    // Wrapped opens on 1 December and covers January to November, so it stays the
    // same however late it is opened.
    const counted = new RegExp(`^${year}-(0[1-9]|1[01])-(0[1-9]|[12]\\d|3[01])T([01]\\d|2[0-3])$`);
    const ids = Object.keys(SERVICES);
    const valid = n => Number.isSafeInteger(n) && n > 0;
    const entries = Object.entries(log || {}).filter(([key, counts]) => counted.test(key) && ids.some(id => valid(counts?.[id]))).sort();
    const months = Array.from({ length: 12 }, () => ({}));
    const hours = Array.from({ length: 24 }, () => ({ n: 0 }));
    const weekdays = Array(7).fill(0);
    const weeks = Array(48).fill(0);
    const days = {};
    const byService = {};
    let total = 0;
    for (const [key, counts] of entries) {
        const [day, hour] = [key.slice(0, 10), Number(key.slice(11))];
        const date = new Date(`${day}T12:00:00`);
        const week = weekOf(date, year);
        for (const id of ids) {
            const n = counts[id];
            if (!valid(n)) continue;
            total += n;
            byService[id] = (byService[id] || 0) + n;
            months[date.getMonth()][id] = (months[date.getMonth()][id] || 0) + n;
            hours[hour].n += n;
            hours[hour][id] = (hours[hour][id] || 0) + n;
            weekdays[date.getDay()] += n;
            weeks[week] += n;
            days[day] = (days[day] || 0) + n;
        }
    }
    const services = Object.entries(byService).map(([id, n]) => ({ id, name: SERVICES[id], n })).sort((a, b) => b.n - a.n);
    const rankedDays = Object.entries(days).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const monthTotals = months.map(m => sum(Object.values(m)));
    // A day runs from four in the morning: one o'clock is late, not early.
    const day = Array.from({ length: 24 }, (_, i) => (i + 4) % 24).filter(h => hours[h].n);
    const between = test => share(sum(hours.map((h, i) => (test(i) ? h.n : 0))), total);
    const stats = {
        year, total, services, months, monthTotals, hours, weeks, weekdays,
        minutes: total ? Math.max(1, Math.floor(total * SECONDS_PER_SIGN_IN / 60)) : 0,
        activeDays: rankedDays.length,
        busiest: { day: rankedDays[0]?.[0], n: rankedDays[0]?.[1] || 0 },
        peakMonth: monthTotals.indexOf(Math.max(...monthTotals)),
        peakHour: hours.reduce((best, h, i) => (h.n > hours[best].n ? i : best), 0),
        firstHour: day[0],
        lastHour: day.at(-1),
        shares: {
            morning: between(i => i >= 4 && i < 9),
            night: between(i => i >= 21 || i < 4),
            sunday: share(weekdays[0], total),
            crunch: share(sum(rankedDays.slice(0, 10).map(d => d[1])), total),
            top: share(services[0]?.n || 0, total),
            least: services.length === 3 ? share(services[2].n, total) : 0
        },
        seed: hash(JSON.stringify(entries))
    };
    stats.type = pickType(stats);
    return stats;
}

// Each type has a level that is usual for a student. The type that stands out
// the most from its usual level is yours.
const TYPES = [
    { id: 'night', name: 'Yökyöpeli', usual: 0.16, of: s => s.shares.night, why: s => `${percent(s.shares.night)} kirjautumisistasi oli iltayhdeksän jälkeen.` },
    { id: 'morning', name: 'Aamuvirkku', usual: 0.3, of: s => s.shares.morning, why: s => `${percent(s.shares.morning)} kirjautumisistasi oli ennen aamuyhdeksää.` },
    { id: 'crunch', name: 'Loppukirijä', usual: 0.2, of: s => s.shares.crunch, why: s => (s.activeDays > 10 ? `Kymmenen kovinta päivääsi toivat ${percent(s.shares.crunch)} koko vuodesta.` : `Koko vuotesi mahtui ${s.activeDays === 1 ? 'yhteen' : s.activeDays} päivään.`) },
    { id: 'sunday', name: 'Sunnuntai-sankari', usual: 0.12, of: s => s.shares.sunday, why: s => `${percent(s.shares.sunday)} kirjautumisistasi osui sunnuntaihin.` },
    { id: 'loyal', name: 'Yhden kirjan ihminen', usual: 0.62, of: s => s.shares.top, why: s => `${percent(s.shares.top)} vuodestasi oli pelkkää ${s.services[0].name === 'Nova' ? 'Novaa' : s.services[0].name === 'Studeo' ? 'Studeota' : 'Kampusta'}.` },
    { id: 'juggler', name: 'Kolmen kirjan jonglööri', usual: 0.17, of: s => s.shares.least, why: () => 'Kampus, Nova ja Studeo pysyivät kaikki ilmassa.' }
];

function pickType(stats) {
    if (stats.total < 40) return { id: 'light', name: 'Harvinainen vieras', why: `${times(stats.total)}. Laatu korvaa määrän.` };
    const best = TYPES.map(t => ({ t, score: t.of(stats) / t.usual })).sort((a, b) => b.score - a.score)[0].t;
    return { id: best.id, name: best.name, why: best.why(stats) };
}

export function duration(minutes) {
    return minutes < 60 ? [[minutes, 'min']] : [[Math.floor(minutes / 60), 'h'], [minutes % 60, 'min']];
}

export function dateText(day) {
    const [, month, date] = day.split('-').map(Number);
    return `${date}. ${MONTHS[month - 1]}ta`;
}
