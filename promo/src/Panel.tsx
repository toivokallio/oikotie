import React from 'react';
import { Mark } from './Mark';
import { T } from './theme';

// The sign-in panel exactly as scripts/content-common.js draws it on the page:
// the mark, one line, and the route as three bars. `step` is the current page.
export const Panel: React.FC<{ title: string; labels: [string, string, string]; step: number; scale?: number }> = ({ title, labels, step, scale = 1 }) => {
  const s = (n: number) => n * scale;
  return (
    <div style={{ width: s(360), padding: s(20), borderRadius: s(16), background: T.raised, color: T.text, boxShadow: `0 ${s(1)}px ${s(2)}px rgba(15,46,39,.08), 0 ${s(12)}px ${s(32)}px rgba(15,46,39,.16)` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: s(12), fontSize: s(15), fontWeight: 600 }}>
        <Mark size={s(28)} />
        <span>
          {title}
          <span style={{ display: 'inline-flex', gap: s(3), marginLeft: s(5) }}>
            {[1, 0.6, 0.3].map((o) => (
              <i key={o} style={{ width: s(4), height: s(4), borderRadius: '50%', background: T.text, opacity: o }} />
            ))}
          </span>
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: s(6), marginTop: s(16) }}>
        {labels.map((label, i) => (
          <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: s(8) }}>
            <div style={{ position: 'relative', height: s(4), borderRadius: s(2), background: T.lineSoft, overflow: 'hidden' }}>
              <div style={{ position: 'absolute', inset: 0, borderRadius: s(2), background: T.accent, transformOrigin: 'left', transform: `scaleX(${i < step ? 1 : i === step ? 0.62 : 0})` }} />
            </div>
            <div style={{ fontSize: s(12), fontWeight: 500, color: i === step ? T.text : T.muted }}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
