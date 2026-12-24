# Turning on the forms on oikotie.app

`/tuki`, `/ongelma`, `/koulu` and `/palaute` are built (`site/tuki/`,
`site/api/contact.mjs`), but `site/vercel.json` sends them to the Google Forms
until mail works. The extension links to these addresses from 3.3 on, so the
switch needs no new version. `npm run preview:site` shows the real pages.

1. In Resend, add `oikotie.app` (EU region) and make a sending-only key.
2. Set `RESEND_API_KEY` and `CONTACT_TO` in the Vercel project.
3. Remove the four Google Forms redirects for these addresses and point
   `/support` at `/tuki`. Add `/tuki` to `site/sitemap.xml`.
4. Put the section below into PRIVACY.md before "Source", add
   support@oikotie.app to its Contact, update its date and run
   `npm run build:privacy`.
5. After the deploy, send one message from each form and check that it arrives.

---

## The forms on oikotie.app

The support pages on the website are separate from the extension, and nothing is sent until you press Send. What you write, and your email address if you give one, is emailed to the maker of Oikotie so that the problem can be fixed, the school added or your question answered (legitimate interest). The form also uses your IP address for a short while to stop spam.

The website runs on Vercel and the email is sent with Resend; both process the message in the United States, and Resend keeps a copy for 30 days. The emails are deleted within 12 months. There is no other copy and no tracking.

Please don't write passwords or other people's details in the forms. You can ask to see, correct or delete what you sent, or object to its use, at support@oikotie.app. You can also complain to the Finnish Data Protection Ombudsman (tietosuoja.fi).

