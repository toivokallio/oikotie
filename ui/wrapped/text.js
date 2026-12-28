// Everything Wrapped says, in Finnish and English. Lists of [fits, text] are
// alternatives: the log decides which one is used, so both lists of a pair
// need the same length. A hyphen in a Finnish type name only says where the
// word may break; it is not shown on the picture.
const FI_MONTHS = ['tammi', 'helmi', 'maalis', 'huhti', 'touko', 'kesä', 'heinä', 'elo', 'syys', 'loka', 'marras', 'joulu'];
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const cap = s => s[0].toUpperCase() + s.slice(1);
const round = x => Math.round(x * 100);
const FI_ONLY = { kampus: 'Kampusta', nova: 'Novaa', studeo: 'Studeota' };

const fiNumber = n => n.toLocaleString('fi');
const enNumber = n => n.toLocaleString('en');
const fiTimes = n => (n === 1 ? '1 kirjautuminen' : `${fiNumber(n)} kirjautumista`);
const enTimes = n => (n === 1 ? '1 sign-in' : `${enNumber(n)} sign-ins`);

export const TEXTS = {
    fi: {
        title: year => `Oikotie Wrapped ${year}`,
        month: i => cap(`${FI_MONTHS[i]}kuu`),
        shortMonth: i => FI_MONTHS[i],
        day: (d, m) => `${d}.${m}.`,
        number: fiNumber,
        times: fiTimes,
        play: { pause: 'Tauko', resume: 'Jatka', back: 'Edellinen', next: 'Seuraava' },
        intro: 'Kaikki luvut ovat vain tässä selaimessa. Mitään ei lähetetä minnekään.',
        countHead: () => [[true, 'Oikotie kirjasi sinut sisään'], [true, 'Oikotie avasi oven'], [true, 'Oikotie hoiti kirjautumisen']],
        countUnit: n => (n === 1 ? 'kerran' : 'kertaa'),
        countNote: s => [
            [true, 'Jokainen pallo on yksi kirjautuminen. Kokeile koskea niihin.'],
            [s.total < 60, 'Yksi pallo jokaisesta. Mahtuivat hyvin.'],
            [s.total > 250, 'Yksi pallo jokaisesta. Ahdasta tuli.']
        ],
        timeHead: () => [[true, 'Säästit noin'], [true, 'Sait takaisin noin'], [true, 'Kelloosi jäi noin']],
        timeNote: s => [
            [true, 'Kymmenen sekuntia kerrallaan.'],
            [s.minutes < 12, 'Pieni summa, mutta kokonaan sinun.'],
            [s.minutes >= 12 && s.minutes < 60, 'Kymmenen sekuntia kerrallaan. Kukaan ei jäänyt kaipaamaan niitä.'],
            [s.minutes > 60, 'Yli tunti nappeja, joita et koskaan painanut.']
        ],
        raceAsk: 'Kuka voitti vuoden?',
        raceAlone: 'Kisassa oli yksi osallistuja',
        raceWon: name => `${name} vei voiton`,
        raceWonAlone: name => `${name} voitti silti`,
        raceTie: 'Se oli tasapeli',
        raceNoteAlone: 'Muut eivät ilmestyneet paikalle.',
        raceNoteTie: (names, n) => `${names.slice(0, -1).join(', ')} ja ${names.at(-1)} saivat yhtä monta: ${fiTimes(n)}.`,
        raceNote: share => (share < 0.45 ? `Vain ${round(share)} % kaikista. Tiukka kisa.` : `${round(share)} % kaikista kirjautumisistasi.`),
        yearHead: (month, late) => [[true, `${month} oli kovin`], [true, `${month} vei voimat`], [true, `${month} ei antanut armoa`], [late, `${month} karkasi käsistä`]],
        summer: 'kesäloma',
        yearBusiest: (d, m, n) => `Vilkkain päiväsi oli ${d}. ${FI_MONTHS[m - 1]}kuuta: ${fiTimes(n)}.`,
        yearOneDay: 'Kirjauduit vain yhtenä päivänä. Muut olivat vapaata.',
        yearDays: n => `Kirjauduit ${n} eri päivänä. Muut olivat vapaata.`,
        skyHead: (h, night) => [
            [true, `Vakioaikasi on kello ${h}`],
            [night, `Kello ${h} olit vielä hommissa`],
            [h >= 5 && h < 11, `Kello ${h} olit jo hommissa`],
            [h >= 11 && h < 21, `Kello ${h} olet parhaimmillasi`]
        ],
        skyMoon: 'Kuu näki sinut useammin kuin aurinko.',
        skyEarly: h => `Aikaisin kirjautumisesi oli jo kello ${h}. Miksi?`,
        skyNote: (first, last, quiet) => [[true, `Myöhäisin kirjautumisesi oli kello ${last}.`], [quiet, `Ennen kello ${first} Oikotie sai nukkua.`]],
        typeHead: year => `Tyyppisi vuonna ${year}`,
        typeNote: 'Kuvio on tehty sinun vuorokaudestasi: jokainen terälehti on yksi tunti.',
        types: {
            light: ['Harvinainen vieras', s => `${fiTimes(s.total)}. Laatu korvaa määrän.`],
            night: ['Yökyöpeli', s => `${round(s.shares.night)} % kirjautumisistasi oli iltayhdeksän jälkeen.`],
            morning: ['Aamuvirkku', s => `${round(s.shares.morning)} % kirjautumisistasi oli ennen aamuyhdeksää.`],
            crunch: ['Loppukirijä', s => (s.activeDays > 10 ? `Kymmenen kovinta päivääsi toivat ${round(s.shares.crunch)} % koko vuodesta.` : `Koko vuotesi mahtui ${s.activeDays === 1 ? 'yhteen' : s.activeDays} päivään.`)],
            sunday: ['Sunnuntai-sankari', s => `${round(s.shares.sunday)} % kirjautumisistasi osui sunnuntaihin.`],
            loyal: ['Yhden kirjan ihminen', s => `${round(s.shares.top)} % vuodestasi oli pelkkää ${FI_ONLY[s.services[0].id]}.`],
            juggler: ['Kolmen kirjan jonglööri', () => 'Kampus, Nova ja Studeo pysyivät kaikki ilmassa.']
        },
        posterTotal: n => (n === 1 ? 'kirjautuminen' : 'kirjautumista'),
        posterSaved: 'säästetty',
        posterFirst: 'ykkönen',
        posterTie: ['Tasapeli', 'kärjessä'],
        lastHead: () => [[true, 'Siinä oli vuotesi'], [true, 'Se oli siinä'], [true, 'Kiitos vuodesta']],
        save: 'Tallenna kuva',
        saved: 'Tallennettu',
        again: 'Katso uudestaan',
        lastNote: 'Kuva tehtiin tässä selaimessa. Muut näkevät sen vain, jos jaat sen itse.',
        emptyHead: 'Tältä vuodelta ei ole kirjautumisia',
        emptyNote: 'Wrapped laskee kirjautumiset tammikuusta marraskuuhun.'
    },
    en: {
        title: year => `Oikotie Wrapped ${year}`,
        month: i => EN_MONTHS[i],
        shortMonth: i => EN_MONTHS[i].slice(0, 3),
        day: (d, m) => `${d} ${EN_MONTHS[m - 1].slice(0, 3)}`,
        number: enNumber,
        times: enTimes,
        play: { pause: 'Pause', resume: 'Continue', back: 'Previous', next: 'Next' },
        intro: 'Every number stays in this browser. Nothing is sent anywhere.',
        countHead: () => [[true, 'Oikotie signed you in'], [true, 'Oikotie got the door'], [true, 'Oikotie let you in']],
        countUnit: n => (n === 1 ? 'time' : 'times'),
        countNote: s => [
            [true, 'Every ball is one sign-\u2060in. Try touching them.'],
            [s.total < 60, 'One ball for each. Plenty of room.'],
            [s.total > 250, 'One ball for each. It got crowded.']
        ],
        timeHead: () => [[true, 'You saved about'], [true, 'You got back about'], [true, 'Your clock kept about']],
        timeNote: s => [
            [true, 'Ten seconds at a time.'],
            [s.minutes < 12, 'Not much, but all yours.'],
            [s.minutes >= 12 && s.minutes < 60, 'Ten seconds at a time. Nobody missed them.'],
            [s.minutes > 60, 'Over an hour of buttons you never pressed.']
        ],
        raceAsk: 'Who won the year?',
        raceAlone: 'Only one showed up to race',
        raceWon: name => `${name} took the win`,
        raceWonAlone: name => `${name} won anyway`,
        raceTie: 'It was a tie',
        raceNoteAlone: 'The others never turned up.',
        raceNoteTie: (names, n) => `${names.slice(0, -1).join(', ')} and ${names.at(-1)} got the same: ${enTimes(n)}.`,
        raceNote: share => (share < 0.45 ? `Only ${round(share)}% of them all. A close race.` : `${round(share)}% of all your sign-ins.`),
        yearHead: (month, late) => [[true, `${month} was the toughest`], [true, `${month} took it out of you`], [true, `${month} showed no mercy`], [late, `${month} got out of hand`]],
        summer: 'summer',
        yearBusiest: (d, m, n) => `Your busiest day was ${d} ${EN_MONTHS[m - 1]}: ${enTimes(n)}.`,
        yearOneDay: 'You signed in on just one day. The rest were time off.',
        yearDays: n => `You signed in on ${n} different days. The rest were time off.`,
        skyHead: (h, night) => [
            [true, `${h}:00 is your usual time`],
            [night, `At ${h}:00 you were still at it`],
            [h >= 5 && h < 11, `At ${h}:00 you were already at it`],
            [h >= 11 && h < 21, `At ${h}:00 you are at your best`]
        ],
        skyMoon: 'The moon saw more of you than the sun did.',
        skyEarly: h => `Your earliest sign-in was at ${h}:00. Why?`,
        skyNote: (first, last, quiet) => [[true, `Your latest sign-in was around ${last}:00.`], [quiet, `Before ${first}:00 Oikotie got to sleep.`]],
        typeHead: year => `Your type in ${year}`,
        typeNote: 'The pattern is made from your day: every petal is one hour.',
        types: {
            light: ['Rare guest', s => `${enTimes(s.total)}. Quality over quantity.`],
            night: ['Night owl', s => `${round(s.shares.night)}% of your sign-ins came after nine in the evening.`],
            morning: ['Early bird', s => `${round(s.shares.morning)}% of your sign-ins came before nine in the morning.`],
            crunch: ['Last minute sprinter', s => (s.activeDays > 10 ? `Your ten hardest days made up ${round(s.shares.crunch)}% of the whole year.` : `Your whole year fit into ${s.activeDays === 1 ? 'one day' : `${s.activeDays} days`}.`)],
            sunday: ['Sunday hero', s => `${round(s.shares.sunday)}% of your sign-ins landed on a Sunday.`],
            loyal: ['One book person', s => `${round(s.shares.top)}% of your year was pure ${s.services[0].name}.`],
            juggler: ['Three book juggler', () => 'Kampus, Nova and Studeo all stayed in the air.']
        },
        posterTotal: n => (n === 1 ? 'sign-in' : 'sign-ins'),
        posterSaved: 'saved',
        posterFirst: 'came first',
        posterTie: ['A tie', 'at the top'],
        lastHead: () => [[true, 'That was your year'], [true, 'That was that'], [true, 'Thanks for the year']],
        save: 'Save the picture',
        saved: 'Saved',
        again: 'Watch again',
        lastNote: 'The picture was made in this browser. Others only see it if you share it yourself.',
        emptyHead: 'No sign-ins from this year',
        emptyNote: 'Wrapped counts the sign-ins from January to November.'
    }
};
