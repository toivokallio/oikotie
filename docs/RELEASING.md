# Releasing Oikotie

1. Raise `version` in `manifests/base.json` (and in `package.json`).
2. Add English and Finnish notes for it to `docs/release-notes.json`.
3. Run `npm run release`. It builds, tests, lints and packages, and uploads
   nothing. Merge to `main` when it passes.
4. On `main`, run `npm run release -- --publish`. It repeats the checks and
   submits the version to the Chrome Web Store and Firefox Add-ons.
5. `npm run release -- --status` shows how far the reviews are. Each store
   publishes the update by itself once it is approved.
6. Tag the commit and add a GitHub release with the two zips from
   `dist/releases/`: `gh release create v<version> --target <commit> <zips>`.

If one store fails, fix the cause and run step 4 again: a version already
submitted to a store is skipped there.

## Keys, once

The script reads these from the environment, or from a `KEY=value` file named
in `OIKOTIE_KEYS`. Never commit them.

**Firefox** (`AMO_API_KEY`, `AMO_API_SECRET`): generate credentials at
https://addons.mozilla.org/developers/addon/api/key/. The key is the "JWT
issuer", the secret is the "JWT secret".

**Chrome** (`CWS_PUBLISHER_ID`, `CWS_SERVICE_ACCOUNT_JSON`):

1. In a Google Cloud project, turn on the Chrome Web Store API:
   https://console.cloud.google.com/apis/library/chromewebstore.googleapis.com
2. Create a service account, with no roles:
   https://console.cloud.google.com/iam-admin/serviceaccounts. Under its Keys
   tab, add a JSON key. The whole file is `CWS_SERVICE_ACCOUNT_JSON`.
3. In the developer dashboard, https://chrome.google.com/webstore/devconsole,
   add the service account's email address under Account. The publisher ID is
   on the Publisher > Settings page.

## Store pages

The long descriptions are in `docs/store/`, the icon is `ui/icons/icon128.png`,
and `npm run build:store` renders the images into `dist/store/{fi,en}/`.

- **Firefox:** `npm run release -- --publish --listing` updates the
  descriptions and icon along with the version, and leaves the screenshots
  alone. `--images` replaces them with `00-listing`, deleting the ones on the page.
- **Chrome:** no API for the page. Paste the description and upload the
  440x280 tile and the 1400x560 marquee in the dashboard. The one screenshot
  is `dist/store/fi/00-listing-1280x800.png`, the tilted panel. The name and short description come from the package.

## Before a release, in real browsers

The login tests inject the scripts into a page, so they never see the popup
window, the background script or site access. Two tests load the built extension:

- `CHROME_TESTING_PATH=/path/to/chrome npm run test:chrome` (Chrome for Testing:
  `npx @puppeteer/browsers install chrome@stable`): the popup's width, an empty
  error list, and asking for the login sites when Chrome holds them back.
- `FIREFOX_PATH=/path/to/firefox npm run test:firefox`: settings open on
  install, lost site access is noticed and given back with one press, and Nova
  runs up to the school's login page.
