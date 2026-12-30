# Oikotie design

Oikotie is a small tool that should feel like a well-made one: quiet, exact,
and finished in every state. The look is "paper": white surfaces, near-black
ink and one spruce green accent. The brand marks stay as they were (the
cut-corner O with its lime stroke, Schibsted Grotesk); lime lives only in the
logo. Picked in December 2026 over a spruce-and-lime look and a system-font
look.

Support pages (`site/tuki/`): `/tuki`, `/ongelma`, `/koulu` and `/palaute` are one file;
the forms go to `site/api/contact.mjs`, which emails them. See them with `npm run preview:site`.

Every surface shares the tokens in [ui/brand.css](../ui/brand.css). The in-page
overlays restate them in `OVERLAY_TOKENS` in
[scripts/content-common.js](../scripts/content-common.js) and the site in its
own `<style>`; change all three together.

## Rules

Each rule is checkable on a screenshot.

1. **One job per surface.** The popup answers "is it on, and for which
   school?". Settings asks three questions. An overlay says what is happening
   now. Anything else is one click away or gone.
   *(Refactoring UI, "Start with too much white space"; Apple HIG, "Clarity")*
2. **Three weights: 400, 500, 600.** No 700 or 800, anywhere, including the
   site's hero. Hierarchy comes from size and tone, not boldness.
   *(Vercel Geist type scale; Linear's marketing site)*
3. **Five text sizes per surface.** Extension: 20 title, 15 section, 14 body,
   13 label, 12 meta. Site: 56/40 hero, 32 section, 19 lede, 17 body, 14 meta.
4. **Sentence case labels.** No small uppercase letter-spaced eyebrows, no
   "1 ·" step numbers in front of section titles.
5. **Ink for actions, one green for state.** Primary buttons are near-black
   ink (light ink in dark mode). Spruce green `#0f5a48` (`#4fb894` in dark) is
   the only colour, and it means "on" or "done": switches, progress, focus,
   the selected option. Lime appears only inside the logo. Red only for
   errors, always with words.
   *(WCAG 2.2 1.4.11: 3:1 for controls; 1.4.3: 4.5:1 for text)*
6. **Light and dark, following the device.** Dark is a neutral near-black, designed:
   surfaces get lighter as they rise (page, raised, overlay). Both themes pass
   4.5:1 for text and 3:1 for borders and controls.
7. **Flat.** No gradients, no tilted or 3D devices, no glow, no stacked cards.
   Hairlines separate rows; one border or one shadow per surface, never both.
   Real screenshots shown flat and at a size where they are readable.
   Two exceptions. The site's sign-in replay: a macOS window, with traffic
   lights, a hairline edge and a Mac's deep shadow. And the store picture's
   tilted panel (`promo/src/Listing.tsx`): it follows the one Toivo made by hand
   in Figma, kept at his request on 24 Dec 2026.
8. **One radius per component type.** 14 large surfaces and dialogs, 10 menus
   and grouped lists, 8 buttons and inputs, full round for switches.
9. **Material Symbols Rounded, inline SVG.** No home-made icons and no emoji.
   Sizes 16, 20, 24. Brand marks (the O, GitHub, browser logos) are the only
   exceptions.
10. **Every state is designed.** First run, paused, unsupported school, long
    school names, English and Finnish, keyboard only, 200 % zoom, phone width
    for anything that can open in a tab. Motion is 180-240 ms, opacity and
    transform only, and stops under `prefers-reduced-motion`.

## When a step goes wrong

Every hop is someone else's server, so the sign-in panel has three more
states (preview them in the gallery):

- **Slow.** After 8 seconds on one step the panel names the site it is
  waiting on ("MPASSid on nyt hidas.") and offers "Kirjaudun itse", which
  closes it and keeps Oikotie off that tab for three minutes. Esc does the same.
- **Failed.** When a step runs out of time the panel becomes a plain message
  with no veil: the site isn't responding, or the page has changed. Oikotie
  stops on that tab; it never just disappears.
- **Loop.** More than six automatic clicks on one tab and site within three
  minutes means the login is going round in circles: stop and say so. The
  school's Sign in button gets at most two tries, and none at all once the
  school shows an error, so a rejected password is never retried.

## Wrapped

Every December Oikotie shows the year's sign-ins as eight cards
([ui/wrapped/](../ui/wrapped/)). It has its own loud look (blue, red, yellow,
pink; Dela Gothic One and Familjen Grotesk), used nowhere else except its box
in the popup.

- Everything is worked out on the device from the sign-in log. No server, no
  yearly work: the device's clock turns it on on 1 December and off on 1 January.
- It needs five sign-ins between January and November. Below that, nothing shows.
- Until it is opened the icon carries a "1", the popup a big box, and the
  sign-in panel a note at most five times. After that only a small box is left.
  "!" on the icon always wins, and a milestone waits its turn.
- All words are in `ui/wrapped/text.js`, in Finnish and English.
- `npm run preview`, then `/wrapped/` plays it with made-up students and
  `/wrapped/launch.html` acts out 1 December. Neither is in the extension.

## Copy

Finnish first, everywhere; English mirrors it and is only shown when chosen.
Most users are pupils, students and teachers, not technical people:

- Say what happens in everyday words: "painaa napit", "lisäosa", "selain
  täyttää salasanan". No web addresses, "MPASSid" only where the user sees that
  name on the page, no "välivaiheet", "tunnukset", "lähdekoodi".
- A bit playful, in small doses. Jokes belong on the site and in the small
  hiccups ("Oikotie eksyi"). Where the user must do something, or something
  concerns their password, the words are plain and exact.
- Verbs on buttons ("Valitse koulu", "Tallenna"). Short. No hype.
- About passwords, claim only what the code does: Oikotie never saves or sends
  one. It does check that the field is filled in, so never write "ei lue".

## Checking it

`npm run preview` serves every surface with the extension APIs stubbed:
http://localhost:3123/ is a gallery of screenshots of all states, in light and
dark; each opens the live page. It uses screenshots because the preview proxy
forbids iframes. Make or refresh them with
`node dev/shots.mjs dev/shots`.
