import React from 'react';
import { AbsoluteFill } from 'remotion';
import { fontFamily } from './font';
import { Collage } from './Collage';

export type ListingProps = { highlight: string; size: number; sub: string };

// The store screenshot: the name on the left, a tilted tablet with the whole
// sign-in on the right. Composed after the original hand-made image, and
// the one the store pages use.
export const Listing: React.FC<ListingProps> = ({ highlight, size, sub }) => {
  const screenW = 690, screenH = 460, bezel = 16;

  return (
    <AbsoluteFill style={{ fontFamily, color: '#0f2e27', background: 'linear-gradient(180deg, #d6e5dc 0%, #e9f0eb 52%, #f6f8f5 100%)', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 64, top: 0, bottom: 0, width: 480, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <h1 style={{ margin: 0, fontSize: 64, lineHeight: 1.1, fontWeight: 800, letterSpacing: '-0.045em' }}>
          Oikotie
          <br />
          <span style={{ display: 'inline-block', fontSize: size, background: '#c6f24e', padding: '0 0.12em', margin: '0 -0.12em', borderRadius: '0.1em', whiteSpace: 'nowrap' }}>{highlight}</span>
        </h1>
        <p style={{ margin: '28px 0 0', fontSize: 23, lineHeight: 1.4, color: '#4a5d57', fontWeight: 500, maxWidth: 420 }}>{sub}</p>
      </div>

      <div style={{ position: 'absolute', left: 512, top: 156, width: screenW + bezel * 2, height: screenH + bezel * 2, perspective: 2200, perspectiveOrigin: '30% 40%' }}>
        <div style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: 'rotateX(22deg) rotateY(-16deg) rotateZ(7deg)' }}>
          {/* the tablet's edge: a darker plate a few px behind the face */}
          <div style={{ position: 'absolute', inset: 0, borderRadius: 34, background: '#c4cec8', transform: 'translateZ(-16px)', boxShadow: '30px 60px 90px rgba(15,46,39,.30)' }} />
          <div style={{ position: 'absolute', inset: 0, borderRadius: 34, background: '#fbfcfa', padding: bezel, boxShadow: 'inset 0 0 0 1px rgba(15,46,39,.08)' }}>
            <div style={{ width: screenW, height: screenH, borderRadius: 20, overflow: 'hidden' }}>
              <Collage width={screenW} height={screenH} />
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
