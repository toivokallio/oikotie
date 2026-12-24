# Store listing copy — Oikotie

Copy for the Chrome Web Store and Firefox Add-ons (AMO) listings. Keep this in
sync with the manifest and README when the extension changes.

Character limits: Chrome short description 132, AMO summary 250. Chrome takes
the extension **name** from the manifest (`Oikotie`) and it cannot differ in
the listing, so discoverability keywords (Kampus, Nova, Studeo, MPASSid) have
to live in the descriptions. AMO lets you edit the name; keep it `Oikotie`.

---

## Short description / summary

> Hoitaa kirjautumisen Kampukseen, Novaan ja Studeoon puolestasi.

> Handles signing in to Kampus, Nova and Studeo for you.

Chrome takes it from the manifest (Finnish); `npm run release -- --publish
--listing` sends both to AMO.

The Chrome link keeps the old `kampus-auto-login` slug on purpose: Chrome resolves by the ID alone and the slug is cosmetic, so it never needs updating.

---

## Long descriptions

In [store/description.fi.txt](store/description.fi.txt) and [store/description.en.txt](store/description.en.txt), plain text ready to paste.

---

Release notes from 3.2 on live in [release-notes.json](release-notes.json), which `npm run release` sends to AMO.

---

## Release notes — v3.1

**English**

> A new look: fresh colours, a new icon and a clearer settings page.
>
> Oikotie now works for **every school in MPASSid**, not only fully supported ones. It takes you all the way to your school's login page; where it doesn't yet know your school's login address, you sign in there yourself.
>
> Also: Finnish is now the default language, and a fix for a bug that could pick the wrong school in MPASSid when your browser remembered another one.

**Suomeksi**

> Uusi ilme: uudet värit, uusi kuvake ja selkeämpi asetussivu.
>
> Oikotie toimii nyt **kaikille MPASSidin kouluille**, ei vain täysin tuetuille. Se vie sinut koulusi kirjautumissivulle asti; jos koulusi kirjautumisosoitetta ei vielä tunneta, kirjaudut siellä itse.
>
> Lisäksi: suomi on nyt oletuskieli, ja korjattu virhe, jonka vuoksi MPASSidissä saattoi valikoitua väärä koulu, jos selain muisti toisen.

No new permissions, so Chrome does not ask users to re-approve this update.

---

## Release notes — v3.0

**English**

> Oikotie now signs you in to **Nova** and **Studeo** as well as Kampus — and has a new name to match (previously *Kampus Auto Login*). Same extension, same settings; your school carries over.
>
> **Chrome users:** this update adds access to nova.otava.fi and studeo.fi, so Chrome will disable the extension until you re-approve it. Click the extension icon and accept the new permissions.
>
> Also new: switch each service on or off separately from the popup; Nova user type and Studeo grade level in settings; far more reliable on slow connections; new icon and colour.

**Suomeksi**

> Oikotie kirjaa sinut nyt myös **Novaan** ja **Studeoon** Kampuksen lisäksi — ja on saanut nimen, joka sopii siihen (aiemmin *Kampus Auto Login*). Sama laajennus, samat asetukset; koulusi säilyy.
>
> **Chrome-käyttäjät:** päivitys lisää oikeudet nova.otava.fi- ja studeo.fi-sivustoille, joten Chrome poistaa laajennuksen käytöstä, kunnes hyväksyt ne uudelleen. Klikkaa laajennuksen kuvaketta ja hyväksy uudet oikeudet.
>
> Lisäksi: palvelut voi kytkeä erikseen päälle tai pois; Nova-käyttäjätyyppi ja Studeon kouluaste asetuksissa; huomattavasti luotettavampi hitailla yhteyksillä; uusi kuvake ja väri.

---

## Chrome Web Store — Privacy practices tab

These are required and are the most common reason for review rejection. Answer exactly.

**Single purpose description**

> Automates the repetitive steps of signing in to Kampus, Nova and Studeo through MPASSid, by clicking the buttons the user would otherwise click themselves.

**Permission justifications**

| Permission | Justification |
|---|---|
| `storage` | Saves the user's settings: chosen school, its login address, role, school level, interface language and on/off toggles. During a sign-in it also keeps a temporary local note of which step the sign-in has reached, and it keeps a local log of the sign-ins it has handled (service, date and hour, about a year), used only to show the user their time saved. Usernames and passwords are never stored. |
| `scripting` | Registers the login-page content script for the one school login domain the user selects in settings. Done at runtime so the extension only ever gets access to that single domain, never to every school's. |
| Host: `kirjautuminen.sanomapro.fi`, `sanomapro.fi`, `www.sanomapro.fi` | Kampus login and landing pages, where the extension clicks the MPASSid button and redirects the landing page to Kampus. |
| Host: `nova.otava.fi` | Nova landing and login pages, where the extension picks the user's role and clicks the MPASSid button. |
| Host: `studeo.fi`, `www.studeo.fi`, `app.studeo.fi` | Studeo landing, login and grade-level pages, where the extension clicks through to MPASSid. |
| Host: `mpass-proxy.csc.fi` | The MPASSid school picker shared by all three services, where the extension selects the user's configured school. |
| Optional host: `https://*/adfs/ls/*` | A template only. The extension requests exactly one origin from it — the school login domain the user picks — and continues the login there once the browser has autofilled saved credentials. It is never granted as a wildcard. |

**Remote code:** No. All code is packaged with the extension.

**Data usage:** The extension does not collect, transmit or sell any user data. It makes no network requests. Settings are kept in browser extension storage only (and synced between the user's own browsers if they have browser sync on).

Certify: does not sell data · does not use data for unrelated purposes · does not use data for creditworthiness or lending.

---

## AMO — listing fields

- **Categories:** Other. (Not Privacy & Security — it isn't a privacy tool, and reviewers dislike category padding.)
- **Email:** support@oikotie.app, once a test mail has arrived.
- **Description markup:** AMO accepts `<b> <i> <a> <ul> <ol> <li>` — use them for the headings and lists; plain Markdown is not rendered.
- **Release notes:** sent by `npm run release` from [release-notes.json](release-notes.json), without any Chrome re-approval paragraph — Firefox grants new host permissions on update without disabling the add-on.
- **Support site:** https://github.com/toivokallio/oikotie/issues
- **Homepage:** https://github.com/toivokallio/oikotie
- **License:** GNU General Public License v3.0
- **Slug:** `oikotie` (change from `kampus-auto-login` **before** sharing any link)
- **Notes to reviewer:** Open source at the homepage URL. The extension automates button clicks on three specific Finnish school-platform login flows; it never stores or transmits credentials (it only checks that the browser has filled in the fields), and makes no network requests. Test account: none needed to see the flow up to the credential prompt — visiting nova.otava.fi with a school configured shows the automation.
