// QuiverAI visual language, from DESIGN.md at the repo root.
// Token names match that file. `quiver` holds the exact oklch values for styled
// components; `quiverHex` holds the same colours as hex for MUI, which cannot
// read oklch. Keep the two in step when the design file changes.
import { DownIcon } from '../icons'
import { createTheme } from '@mui/material/styles'
import '@fontsource-variable/geist'

export const quiver = {
  background: 'oklch(0.1 0 0)',
  foreground: 'oklch(0.985 0 0)',
  card: 'oklch(0.15 0 0)',
  cardForeground: 'oklch(0.985 0 0)',
  primary: 'oklch(0.985 0 0)',
  primaryForeground: 'oklch(0.1 0 0)',
  secondary: 'oklch(0.15 0 0)',
  secondaryForeground: 'oklch(0.985 0 0)',
  muted: 'oklch(0.2 0 0)',
  mutedForeground: 'oklch(0.72 0 0)',
  accent: 'oklch(0.22 0 0)',
  accentForeground: 'oklch(0.985 0 0)',
  border: 'oklch(0.26 0 0)',
  input: 'oklch(0.26 0 0)',
  ring: 'oklch(0.985 0 0)',
  sidebar: 'oklch(0.12 0 0)',
  surface: 'oklch(0.13 0 0)',
  destructive: 'oklch(0.5647 0.2074 32.9864)',
  // Accent: primary actions, active states and focus. Text stays ink.
  brand: 'oklch(0.5461 0.2152 262.8809)',
  brandForeground: 'oklch(1 0 0)',
  brandSoft: 'oklch(0.28 0.09 262)',
  success: 'oklch(0.59 0.13 150)',
  successSoft: 'oklch(0.965 0.03 155)',
  info: 'oklch(0.5461 0.2152 262.8809)',
  infoSoft: 'oklch(0.9705 0.0142 254.6042)',
  warning: 'oklch(0.2791 0.0742 45.6352)',
  warningSoft: 'oklch(0.9619 0.058 95.6174)',
  warningBorder: 'oklch(0.9243 0.1151 95.7459)',
  // Hairline edge used by raised panels: ring-1 ring-foreground/10.
  panelEdge: '0 0 0 1px oklch(0.145 0 0 / 0.1)',
  radius: {
    md: '0.5rem',
    lg: '0.625rem',
    xl: '0.875rem',
    '2xl': '1.075rem',
  },
  font: '"Inter", system-ui, sans-serif',
  fontMono: '"Geist Mono", ui-monospace, monospace',
} as const

export const quiverHex = {
  background: '#0c0c0c',
  foreground: '#fafafa',
  card: '#141414',
  primary: '#fafafa',
  primaryForeground: '#0a0a0a',
  secondary: '#141414',
  secondaryForeground: '#fafafa',
  muted: '#1a1a1a',
  mutedForeground: '#a3a3a3',
  accent: '#1f1f1f',
  accentForeground: '#fafafa',
  border: '#262626',
  sidebar: '#111111',
  brand: '#2563eb',
  brandSoft: '#0f1d3d',
  destructive: '#d42c02',
  success: '#389252',
  info: '#2563eb',
  warning: '#b45309',
} as const

// MUI theme for the signed-in workspace. `primary` and `secondary` are the blue
// accent, so existing `color="secondary"` buttons pick up the accent.
export const quiverMuiTheme = createTheme({
  palette: {
    mode: 'dark',
    background: { default: quiverHex.background, paper: quiverHex.card },
    text: { primary: quiverHex.foreground, secondary: quiverHex.mutedForeground },
    divider: quiverHex.border,
    primary: { main: quiverHex.primary, contrastText: quiverHex.primaryForeground },
    secondary: { main: quiverHex.primary, contrastText: quiverHex.primaryForeground },
    error: { main: quiverHex.destructive },
    success: { main: quiverHex.success },
    info: { main: quiverHex.info },
    warning: { main: quiverHex.warning },
  },
  shape: { borderRadius: 8 },
  components: {
    // Aura buttons are pills.
    MuiButton: { styleOverrides: { root: { borderRadius: 999, paddingInline: 20 } } },
    MuiSelect: { defaultProps: { IconComponent: DownIcon } },
  },
  typography: {
    fontFamily: '"Inter", system-ui, sans-serif',
    button: { textTransform: 'none', fontWeight: 500 },
  },
})
