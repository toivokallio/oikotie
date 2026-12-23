// Mirrors the extension's design tokens (ui/brand.css, scripts/content-common.js).
export const T = {
  // Logo only.
  spruce: '#0f2e27',
  signal: '#c6f24e',
  markRing: '#f4f6f3',
  // The one accent colour (progress fill, switches).
  accent: '#0f5a48',
  text: '#141a18',
  muted: '#5a625f',
  // Store pages sit on white, so the canvas is the faint grey, not white.
  page: '#f2f3f1',
  raised: '#ffffff',
  sunken: '#eceeed',
  line: '#dfe2e0',
  lineSoft: '#eceeed',
} as const;
