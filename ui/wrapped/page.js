// The yearly Wrapped, made on the spot from the sign-in log on this device.
// Every year works the same way: nothing here has to be updated for a new one.
/* global extensionApi, getLanguage */
import { play } from './player.js';
import { summarise } from './stats.js';
import { TEXTS } from './text.js';

const now = new Date();
// Out in December, about the same year. A tab opened later still shows the
// year that ended.
const year = now.getMonth() === 11 ? now.getFullYear() : now.getFullYear() - 1;

const lang = await getLanguage();
document.documentElement.lang = lang;
document.title = TEXTS[lang].title(year);

let log = {};
try {
    log = (await extensionApi.storage.local.get({ signIns: null })).signIns?.log;
} catch (error) {
    console.error('Oikotie: could not read the sign-in log', error);
}
await Promise.all([
    document.fonts.load('40px "Dela Gothic One"', 'Aäö1'),
    document.fonts.load('600 20px "Familjen Grotesk"', 'Aäö1')
]).catch(() => {});
if (document.hidden) await new Promise((seen) => document.addEventListener('visibilitychange', seen, { once: true }));
play(document.getElementById('stage'), summarise(log, year), { lang });
// Seen: the "1" leaves the toolbar icon and the box in the popup shrinks.
extensionApi.storage.local.set({ wrappedSeen: year }).catch((error) => console.error('Oikotie: could not save that Wrapped was opened', error));
