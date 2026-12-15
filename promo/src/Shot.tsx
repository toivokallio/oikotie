import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { fontFamily } from './font';
import { Mark } from './Mark';
import { Panel } from './Panel';
import { Window } from './Window';
import { T } from './theme';

export type ShotProps = {
  headline: string;
  /** Show the Oikotie lockup above the headline: on the first image only. */
  lockup?: boolean;
  sub: string;
  /** What the window shows: one page of the sign-in, with the panel at `step`, or the popup. */
  screen:
    | { kind: 'page'; src: string; host: string; step?: number; ratio?: number; panelTitle?: string; labels?: [string, string, string] }
    | { kind: 'popup'; src: string };
};

// 1280x800 store screenshot: one claim on the left, the real thing on the
// right, flat, inside the frame.
export const Shot: React.FC<ShotProps> = ({ headline, sub, lockup = false, screen }) => (
  <AbsoluteFill style={{ fontFamily, color: T.text, background: T.page, overflow: 'hidden' }}>
    <div style={{ position: 'absolute', left: 72, top: 0, bottom: 0, width: 390, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      {lockup && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em', marginBottom: 40 }}>
          <Mark size={36} /> <span>Oikotie</span>
        </div>
      )}
      <h1 style={{ margin: 0, fontSize: 50, lineHeight: 1.08, fontWeight: 600, letterSpacing: '-0.035em' }}>{headline}</h1>
      <p style={{ margin: '24px 0 0', fontSize: 22, lineHeight: 1.45, color: T.muted, fontWeight: 400 }}>{sub}</p>
    </div>

    {screen.kind === 'page' ? (
      <div style={{ position: 'absolute', right: 72, top: 400, transform: 'translateY(-50%)' }}>
        <Window width={700} host={screen.host} src={screen.src} ratio={screen.ratio} veil={screen.step !== undefined}>
          {screen.step !== undefined && (
            <div style={{ position: 'absolute', top: 48, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
              <Panel title={screen.panelTitle ?? ""} labels={screen.labels ?? ["", "", ""]} step={screen.step} />
            </div>
          )}
        </Window>
      </div>
    ) : (
      <div style={{ position: 'absolute', right: 140, top: 400, transform: 'translateY(-50%)', width: 440, borderRadius: 18, overflow: 'hidden', border: `1px solid ${T.line}`, boxShadow: '0 1px 2px rgba(15,46,39,.06), 0 32px 64px -16px rgba(15,46,39,.22)' }}>
        <Img src={staticFile(screen.src)} style={{ display: 'block', width: '100%' }} />
      </div>
    )}
  </AbsoluteFill>
);
