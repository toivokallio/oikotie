import React from 'react';
import { Img, staticFile } from 'remotion';
import { T } from './theme';

// A plain browser window: one address bar, the page, nothing else. No device
// bezel, no tilt. `children` sit over the page (the extension's panel).
export const Window: React.FC<{ width: number; host: string; src: string; veil?: boolean; ratio?: number; children?: React.ReactNode }> = ({ width, host, src, veil, ratio = 10 / 16, children }) => {
  const pageH = Math.round(width * ratio);
  return (
    <div style={{ width, borderRadius: 16, overflow: 'hidden', background: T.raised, border: `1px solid ${T.line}`, boxShadow: '0 1px 2px rgba(15,46,39,.06), 0 32px 64px -16px rgba(15,46,39,.22)' }}>
      <div style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', borderBottom: `1px solid ${T.lineSoft}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 30, padding: '0 16px', minWidth: 380, justifyContent: 'center', borderRadius: 8, background: T.sunken, color: T.muted, fontSize: 15 }}>
          <svg width={15} height={15} viewBox="0 -960 960 960" fill="currentColor"><path d="M240-80q-33 0-56.5-23.5T160-160v-400q0-33 23.5-56.5T240-640h40v-80q0-83 58.5-141.5T480-920q83 0 141.5 58.5T680-720v80h40q33 0 56.5 23.5T800-560v400q0 33-23.5 56.5T720-80H240Zm240-200q33 0 56.5-23.5T560-360q0-33-23.5-56.5T480-440q-33 0-56.5 23.5T400-360q0 33 23.5 56.5T480-280ZM360-640h240v-80q0-50-35-85t-85-35q-50 0-85 35t-35 85v80Z" /></svg>
          {host}
        </div>
      </div>
      <div style={{ position: 'relative', height: pageH, background: '#fff' }}>
        <Img src={staticFile(src)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center' }} />
        {veil && <div style={{ position: 'absolute', inset: 0, background: 'rgba(244,246,243,.72)' }} />}
        {children}
      </div>
    </div>
  );
};
