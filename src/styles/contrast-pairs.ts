// Foreground/background token pairs that must meet WCAG AA, checked in light
// and dark by src/styles/__tests__/contrast.spec.ts. 4.5:1 for text, 3:1 for
// focus indicators and control boundaries. Every `--syntax-*` token is also
// checked against `--color-code-bg` at 4.5:1, without being listed here.

export interface ContrastPair {
  fg: string
  bg: string
  min: 4.5 | 3
  use: string
}

export const contrastPairs: ContrastPair[] = [
  { fg: '--color-text', bg: '--color-bg', min: 4.5, use: 'Body text' },
  { fg: '--color-muted', bg: '--color-bg', min: 4.5, use: 'Secondary text, captions' },
  { fg: '--color-link', bg: '--color-bg', min: 4.5, use: 'Links' },
  { fg: '--color-error', bg: '--color-bg', min: 4.5, use: 'Error messages' },
  { fg: '--color-text', bg: '--color-surface', min: 4.5, use: 'Text on surfaces (chat bubbles)' },
  { fg: '--color-link', bg: '--color-surface', min: 4.5, use: 'Links in B-Bot’s bubbles' },
  { fg: '--color-muted', bg: '--color-surface', min: 4.5, use: 'Notes in B-Bot’s bubbles' },
  { fg: '--color-error', bg: '--color-surface', min: 4.5, use: 'Errors in B-Bot’s bubbles' },
  { fg: '--color-focus', bg: '--color-surface', min: 3, use: 'Focus ring in B-Bot’s bubbles' },
  { fg: '--color-accent', bg: '--color-bg', min: 4.5, use: 'Accent markers' },
  { fg: '--color-text', bg: '--color-card-bg', min: 4.5, use: 'Text on project cards' },
  { fg: '--color-link', bg: '--color-card-bg', min: 4.5, use: 'Links on project cards' },
  { fg: '--color-text', bg: '--color-code-bg', min: 4.5, use: 'Code' },
  { fg: '--color-text', bg: '--color-notice-bg', min: 4.5, use: 'Notices' },
  { fg: '--color-button-text', bg: '--color-button-bg', min: 4.5, use: 'Buttons' },
  { fg: '--color-focus', bg: '--color-bg', min: 3, use: 'Focus ring' },
  { fg: '--color-focus', bg: '--color-code-bg', min: 3, use: 'Focus ring on code blocks' },
  { fg: '--color-control-border', bg: '--color-bg', min: 3, use: 'Text input border' },
]
