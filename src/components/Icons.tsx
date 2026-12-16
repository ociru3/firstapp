const base = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

export const IconHome = () => (
  <svg {...base}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5.5 9v11h13V9" />
    <path d="M10 20v-5.5h4V20" />
  </svg>
)

export const IconStatement = () => (
  <svg {...base}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
    <path d="M9 8h6M9 12h6M9 16h3" />
  </svg>
)

/** The Pix mark is a trademark, so this is a neutral "send" glyph instead. */
export const IconPix = () => (
  <svg {...base}>
    <path d="M4 12h12" />
    <path d="m12 6 6 6-6 6" />
    <path d="M20 5v14" />
  </svg>
)

export const IconSeal = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
    <circle cx="14" cy="14" r="12.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="14" cy="14" r="8" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" />
    <path d="M10 14.5 13 17l5-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
)
