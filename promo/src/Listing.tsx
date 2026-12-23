import React from 'react';
import { AbsoluteFill } from 'remotion';
import { fontFamily } from './font';
import { Collage } from './Collage';
import { Mark } from './Mark';
import { T } from './theme';

export type ListingProps = { headline: [string, string]; sub: string };

// The store screenshot: one claim on the left, a tilted tablet with the whole
// sign-in on the right. The tablet follows the original hand-made image; the
// rest is the app's own look.
export const Listing: React.FC<ListingProps> = ({ headline, sub }) => {
  const screenW = 690, screenH = 460, bezel = 16;

  return (
    <AbsoluteFill style={{ fontFamily, color: T.text, background: T.page, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 64, top: 0, bottom: 0, width: 440, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 24, fontWeight: 600, letterSpacing: '-0.01em', marginBottom: 32 }}>
          <Mark size={40} /> <span>Oikotie</span>
        </div>
        <h1 style={{ margin: 0, fontSize: 52, lineHeight: 1.08, fontWeight: 600, letterSpacing: '-0.035em', whiteSpace: 'nowrap' }}>
          {headline[0]}
          <br />
          {headline[1]}
        </h1>
        <p style={{ margin: '24px 0 0', fontSize: 22, lineHeight: 1.45, color: T.muted, fontWeight: 400, maxWidth: 400 }}>{sub}</p>
      </div>

      <div style={{ position: 'absolute', left: 512, top: 156, width: screenW + bezel * 2, height: screenH + bezel * 2, perspective: 2200, perspectiveOrigin: '30% 40%' }}>
        <div style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: 'rotateX(22deg) rotateY(-16deg) rotateZ(7deg)' }}>
          {/* the tablet's edge: a darker plate a few px behind the face */}
          <div style={{ position: 'absolute', inset: 0, borderRadius: 34, background: '#c9cdca', transform: 'translateZ(-16px)', boxShadow: '24px 48px 80px rgba(20,26,24,.22)' }} />
          <div style={{ position: 'absolute', inset: 0, borderRadius: 34, background: T.raised, padding: bezel, boxShadow: 'inset 0 0 0 1px rgba(20,26,24,.10)' }}>
            <div style={{ width: screenW, height: screenH, borderRadius: 20, overflow: 'hidden' }}>
              <Collage width={screenW} height={screenH} />
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
