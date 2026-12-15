# Oikotie design

Oikotie is a small tool that should feel like a well-made one: quiet, exact,
and finished in every state. The brand stays as it is (spruce, the lime signal,
Schibsted Grotesk, the cut-corner O). What changed in the December 2026 refresh
is how strictly it is applied.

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
5. **One accent, two roles.** Spruce is the primary action on light surfaces;
   lime is the primary action on spruce and the signal for "on" and "done"
   (switch knobs, checks, the mark). Lime never sits on white as text or as a
   thin line. Red only for errors, always with words.
   *(WCAG 2.2 1.4.11: 3:1 for controls; 1.4.3: 4.5:1 for text)*
6. **Light and dark, following the device.** Dark is spruce-based and designed:
   surfaces get lighter as they rise (page, raised, overlay). Both themes pass
   4.5:1 for text and 3:1 for borders and controls.
7. **Flat.** No gradients, no tilted or 3D devices, no glow, no stacked cards.
   Hairlines separate rows; one border or one shadow per surface, never both.
   Real screenshots shown flat and at a size where they are readable.
8. **One radius per component type.** 16 large surfaces and dialogs, 12 menus
   and grouped lists, 10 buttons and inputs, full round for switches.
9. **Material Symbols Rounded, inline SVG.** No home-made icons and no emoji.
   Sizes 16, 20, 24. Brand marks (the O, GitHub, browser logos) are the only
   exceptions.
10. **Every state is designed.** First run, paused, unsupported school, long
    school names, English and Finnish, keyboard only, 200 % zoom, phone width
    for anything that can open in a tab. Motion is 180-240 ms, opacity and
    transform only, and stops under `prefers-reduced-motion`.

## Copy

Short and plain. Lead with what the user gets. Verbs on buttons ("Valitse
koulu", "Tallenna"). No hype ("seamless", "magic"), no em-dash asides on the
main screens. Finnish first; English mirrors it.

## Checking it

`npm run preview` serves every surface with the extension APIs stubbed:
http://localhost:3123/ is a gallery of all states. `node dev/shots.mjs` writes
screenshots of each state in light and dark to `.scratch/shots/`.
