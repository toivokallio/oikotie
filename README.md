# Oikotie

Skip the login. Oikotie is a browser extension that presses the sign-in buttons for you on the learning platforms Finnish schools use: **Kampus** (Sanoma Pro), **Nova** (Otava) and **Studeo**. It saves about 10 seconds every time you sign in.

Website and help: https://oikotie.app

<p>
  <img src="docs/images/popup.png" width="280" alt="The Oikotie popup: a switch for each service, and the time saved so far">
  &nbsp;
  <img src="docs/images/milestone.png" width="280" alt="The popup celebrating 500 sign-ins with a yellow card and 500 dots">
</p>

## Install

- **Chrome and Edge** — [Chrome Web Store](https://chromewebstore.google.com/detail/jnlidjmljocgjaapbnmfjbkcmghmogkd)
- **Firefox** — [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/2983122/)

## What it does

All three services sign you in through the same MPASSid proxy and then through your own school's login page. Only the first step differs:

| Service | Start at | What it clicks for you |
| --- | --- | --- |
| **Kampus** | `kampus.sanomapro.fi` | The MPASSid button |
| **Nova** | `nova.otava.fi` | Your role, then *MPASSid:llä* — or straight through to the dashboard if you're already signed in |
| **Studeo** | `studeo.fi` | Through to the app, MPASSid, then your grade level |

From there it selects your school on MPASSid, hands off to your school's login page, and continues once your browser has filled in your saved credentials.

**Oikotie never stores or sends your password.** It waits until your browser's own autofill has filled it in and presses the button you would have pressed.

### It stays out of the way

These services log you out on their own schedule, so the same address might be a login page or your dashboard. Oikotie only acts when there is something to act on:

- Already signed in? Nothing happens — no spinner over a page you're using.
- Only the landing pages redirect. Pricing, blog and support pages are left alone.
- Reached MPASSid from a site Oikotie doesn't handle? It stays out of it.
- No school set up yet, or several towns have a school with the same name? It asks instead of guessing.
- A page is slow? It says so. If the page is down or has changed, or the login goes in circles, it stops clicking and lets you sign in yourself.
- Each service can be switched off on its own from the popup.

## The fun part

- **Time saved.** The popup counts the sign-ins Oikotie has handled and how much of your life you got back.
- **Milestones.** After 100, 500 and 1,000 sign-ins, and every full thousand after that, a number appears on the icon. Open the popup and see what happens. (The picture above is a spoiler, sorry.)
- **Oikotie Wrapped.** Coming on 1 December 2027, and every December after that: your year in sign-ins. It isn't in the extension yet, but since version 3.3 Oikotie has been counting for it.

All of it is worked out on your own device. Nobody else sees your numbers, us included.

## Setup

1. Settings open by themselves when you install Oikotie. Later, click the Oikotie icon and then the settings icon.
2. Start typing your school's name and pick it from the list.
3. Say who you are on **Nova** and which school level you are on **Studeo**. Those two ask on the way in, and Oikotie answers for you.
4. Save. If your browser asks for permission for the login pages, choose Allow.

Oikotie takes you to your school's login page at every school on MPASSid's list. Pressing *Sign in* there as well, once your browser has filled in your password, needs the school's AD FS address, which Oikotie knows for Espoo so far. At other schools you press that last button yourself. You can [ask for your school to be added](https://oikotie.app/koulu).

## Privacy

Oikotie never stores or sends your password, contains no analytics and makes no network requests of its own. It keeps these in your browser:

- **Your settings:** your school, its login address, your Nova and Studeo answers, your language and what is switched on. If you have browser sync on, your browser may sync them between your own devices.
- **A log of handled sign-ins:** the service, date and hour, for about a year, and a total. This is what the time saved, the milestones and Wrapped are made from. It stays on that device.
- **A temporary note** of how far a sign-in has got, so it can continue from one page to the next.

It asks for access to the login pages of the supported services, plus the one school login address you pick during setup. The full policy is in [PRIVACY.md](PRIVACY.md), and in Finnish in [PRIVACY.fi.md](PRIVACY.fi.md).

## Help and feedback

Something not working, or an idea? Use the forms at https://oikotie.app/tuki, write to support@oikotie.app or open an [issue](https://github.com/toivokallio/oikotie/issues).

## Development

```bash
npm install
npm run build      # -> dist/chrome/ and dist/firefox/
npm run package    # -> dist/releases/*.zip
npm run release    # check, test and package; add -- --publish to submit to both stores
npm run build:icons   # PNG icons from ui/icons/*.svg
npm run build:store   # store screenshots, promo tile and marquee -> dist/store/{fi,en}/
npm run build:tiles   # real login-page captures for the promo collage -> dist/store/tiles/
npm test           # see below
npm run build:privacy # the website's privacy page, from PRIVACY.md and PRIVACY.fi.md
npm run preview    # every UI surface in a plain tab, extension APIs stubbed -> http://localhost:3123/
npm run preview:site  # the website
npm run shots      # screenshots of every state, light and dark -> .scratch/shots/ (needs CHROME_PATH)
```

Releasing is one command, described in [docs/RELEASING.md](docs/RELEASING.md).

Design rules for the popup, settings, overlays, site and store art are in [docs/DESIGN.md](docs/DESIGN.md).

The store listing images are a small [Remotion](https://www.remotion.dev/) project in `promo/`, kept separate so its dependencies stay out of the extension; run `npm install` there once. `npm run build:store` renders, for each language, five screenshots (1280×800 for Chrome, 2400×1500 for AMO), the promo tile and the marquee. They are built from the captures in `promo/public/tiles/`: `npm run build:tiles` refreshes the login pages; `dashboard.png`, the signed-in Kampus page, is captured by hand with the name replaced; `popup.png` and `popup-en.png` are the popup from `npm run preview`. `npm run studio` in `promo/` edits the layout and copy live.

Load `dist/chrome` via **Load unpacked** at `chrome://extensions/` with Developer mode on. For Firefox, `npm run dev:firefox` opens a temporary profile with the extension loaded; `npm run lint:firefox` validates the build before an AMO upload.

These services change their markup without warning, which is by far the most likely way Oikotie breaks, so the tests drive a real Chrome against the real login pages. `npm test` runs the offline checks plus a live pass over every service; `npm run test:resilience` adds cold and warm sessions and a throttled connection. Set `CHROME_PATH` if Chrome isn't in the default location.

`npm run test:guard` fakes the ways a login goes wrong (a slow page, a page that changed, MPASSid not answering, a login that loops, a school that rejects the password) and checks that Oikotie says what happened, stops clicking and gets out of the way.

Smaller tests cover the school list, the sign-in count, the milestones and the website's forms. `npm run test:chrome` and `npm run test:firefox` load the built extension into a real browser; [docs/RELEASING.md](docs/RELEASING.md) says how to set them up.

Tests stop at the password prompt — finishing a login needs real MPASSid credentials, so a fully rendered login form is the pass condition.

## Disclaimer

Oikotie is an unofficial extension. It is not affiliated with, endorsed by, or supported by Sanoma Pro, Otava, Studeo, MPASSid, or any school or municipality, and it is unrelated to the classifieds site at oikotie.fi.

## License

[GNU General Public License v3.0](LICENSE).

The bundled typefaces in `ui/fonts/`, Schibsted Grotesk, JetBrains Mono and Dela Gothic One, are under the SIL Open Font License 1.1; their license texts are alongside them.
