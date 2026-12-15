import React from 'react';
import { AbsoluteFill } from 'remotion';
import { fontFamily } from './font';
import { Mark } from './Mark';
import { T } from './theme';

// 440x280 small promo tile and 1400x560 marquee share this: the mark, the
// name and one line on snow. Light like the extension itself.
export const Tile: React.FC<{ tagline: string; scale?: number }> = ({ tagline, scale = 1 }) => (
  <AbsoluteFill style={{ fontFamily, background: T.page, color: T.text, alignItems: 'center', justifyContent: 'center' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 24 * scale }}>
      <Mark size={96 * scale} />
      <div>
        <div style={{ fontSize: 50 * scale, fontWeight: 600, letterSpacing: '-0.035em', lineHeight: 1 }}>Oikotie</div>
        <div style={{ marginTop: 12 * scale, fontSize: 17 * scale, fontWeight: 400, color: T.muted, lineHeight: 1.4, maxWidth: 260 * scale, whiteSpace: 'pre-line' }}>{tagline}</div>
      </div>
    </div>
  </AbsoluteFill>
);
