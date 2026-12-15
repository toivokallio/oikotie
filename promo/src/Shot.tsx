import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { fontFamily } from './font';
import { Mark } from './Mark';
import { Panel } from './Panel';
import { Window } from './Window';
import { T } from './theme';

export type ShotProps = {
  headline: string;
  sub: string;
  /** What the window shows: one page of the sign-in, with the panel at `step`, or the popup. */
  screen:
    | { kind: 'page'; src: string; host: string; step?: number; panelTitle: string; labels: [string, string, string] }
    | { kind: 'popup'; src: string };
};

// 1280x800 store screenshot: one claim on the left, the real thing on the
// right, flat. The window runs off the right edge so it reads as a crop of a
// real screen rather than a mockup placed on a card.
export const Shot: React.FC<ShotProps> = ({ headline, sub, screen }) => (
  <AbsoluteFill style={{ fontFamily, color: T.text, background: T.page, overflow: 'hidden' }}>
    <div style={{ position: 'absolute', left: 72, top: 0, bottom: 0, width: 420, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em', marginBottom: 40 }}>
        <Mark size={36} /> <span>Oikotie</span>
      </div>
      <h1 style={{ margin: 0, fontSize: 54, lineHeight: 1.06, fontWeight: 600, letterSpacing: '-0.035em' }}>{headline}</h1>
      <p style={{ margin: '24px 0 0', fontSize: 22, lineHeight: 1.45, color: T.muted, fontWeight: 400 }}>{sub}</p>
    </div>

    {screen.kind === 'page' ? (
      <div style={{ position: 'absolute', left: 548, top: 120 }}>
        <Window width={880} host={screen.host} src={screen.src} veil={screen.step !== undefined}>
          {screen.step !== undefined && (
            <div style={{ position: 'absolute', top: 64, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
              <Panel title={screen.panelTitle} labels={screen.labels} step={screen.step} scale={1.15} />
            </div>
          )}
        </Window>
      </div>
    ) : (
      <div style={{ position: 'absolute', left: 640, top: 96, width: 480, borderRadius: 18, overflow: 'hidden', border: `1px solid ${T.line}`, boxShadow: '0 1px 2px rgba(15,46,39,.06), 0 32px 64px -16px rgba(15,46,39,.22)' }}>
        <Img src={staticFile(screen.src)} style={{ display: 'block', width: '100%' }} />
      </div>
    )}
  </AbsoluteFill>
);
