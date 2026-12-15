import React from 'react';
import { Still } from 'remotion';
import { Shot, ShotProps } from './Shot';
import { Tile } from './Tile';

// The store screenshots, one claim each, in both languages, built from the
// real page captures in public/tiles/.
type Lang = 'fi' | 'en';

const LABELS: Record<Lang, [string, string, string]> = { fi: ['Kampus', 'MPASSid', 'Koulu'], en: ['Kampus', 'MPASSid', 'School'] };
const PANEL: Record<Lang, string> = { fi: 'Kirjaudutaan sisään', en: 'Signing you in' };

const SHOTS: { id: string; props: Record<Lang, ShotProps> }[] = [
  {
    id: 'flow',
    props: {
      fi: { lockup: true, headline: 'Kirjautuminen ilman kiertoteitä.', sub: 'Oikotie klikkaa Kampuksen, Novan ja Studeon kirjautumisen välivaiheet puolestasi.',
        screen: { kind: 'page', src: 'tiles/kampus.png', host: 'kampus.sanomapro.fi', step: 0, panelTitle: PANEL.fi, labels: LABELS.fi } },
      en: { lockup: true, headline: 'Sign in without the detours.', sub: 'Oikotie clicks through the in-between steps of signing in to Kampus, Nova and Studeo.',
        screen: { kind: 'page', src: 'tiles/kampus.png', host: 'kampus.sanomapro.fi', step: 0, panelTitle: PANEL.en, labels: LABELS.en } },
    },
  },
  {
    id: 'school',
    props: {
      fi: { headline: 'Koulusi valitaan puolestasi.', sub: 'Oikotie hakee koulusi MPASSidista ja valitsee sen. Ei kirjoittamista, ei väärää koulua.',
        screen: { kind: 'page', src: 'tiles/mpass.png', host: 'mpass-proxy.csc.fi', step: 1, panelTitle: PANEL.fi, labels: LABELS.fi } },
      en: { headline: 'Your school, picked for you.', sub: 'Oikotie finds your school on MPASSid and picks it. No typing, no wrong school.',
        screen: { kind: 'page', src: 'tiles/mpass.png', host: 'mpass-proxy.csc.fi', step: 1, panelTitle: PANEL.en, labels: LABELS.en } },
    },
  },
  {
    id: 'signed-in',
    props: {
      fi: { headline: 'Etusivulta suoraan omalle sivulle.', sub: 'Selain täyttää salasanan. Tuetuilla kouluilla Oikotie painaa vielä Kirjaudu.',
        screen: { kind: 'page', src: 'tiles/dashboard.png', host: 'kampus.sanomapro.fi', ratio: 0.265 } },
      en: { headline: 'From the front page straight to yours.', sub: 'Your browser fills in the password. For supported schools Oikotie presses Sign in too.',
        screen: { kind: 'page', src: 'tiles/dashboard.png', host: 'kampus.sanomapro.fi', ratio: 0.265 } },
    },
  },
  {
    id: 'popup',
    props: {
      fi: { headline: 'Salasanasi pysyy selaimessasi.', sub: 'Oikotie ei lue eikä tallenna tunnuksiasi, eikä lähetä mitään minnekään.',
        screen: { kind: 'popup', src: 'tiles/popup.png' } },
      en: { headline: 'Your password stays in your browser.', sub: 'Oikotie never reads or stores your credentials, and sends nothing anywhere.',
        screen: { kind: 'popup', src: 'tiles/popup-en.png' } },
    },
  },
];

const TAGLINE: Record<Lang, string> = {
  fi: 'Kirjautuminen ilman kiertoteitä.\nKampus · Nova · Studeo',
  en: 'Sign in without the detours.\nKampus · Nova · Studeo',
};

export const SHOT_IDS = SHOTS.map((shot, i) => `${String(i + 1).padStart(2, '0')}-${shot.id}`);

export const RemotionRoot: React.FC = () => (
  <>
    {(['fi', 'en'] as Lang[]).flatMap((lang) => [
      ...SHOTS.map((shot, i) => (
        <Still key={`${shot.id}-${lang}`} id={`${SHOT_IDS[i]}-${lang}`}
          component={Shot} width={1280} height={800} defaultProps={shot.props[lang]} />
      )),
      <Still key={`tile-${lang}`} id={`promo-tile-${lang}`} component={Tile} width={440} height={280}
        defaultProps={{ tagline: TAGLINE[lang], scale: 1 }} />,
      <Still key={`marquee-${lang}`} id={`marquee-${lang}`} component={Tile} width={1400} height={560}
        defaultProps={{ tagline: TAGLINE[lang], scale: 2 }} />,
    ])}
  </>
);
