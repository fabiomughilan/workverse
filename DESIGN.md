# Workverse design system

## Direction

Calm, professional, dark. The product is a working tool for remote teams, so the site should feel focused and trustworthy rather than playful. The palette and font already in the app are kept, so the landing page and the game look like one product.

Reference research: not yet run. The UXKIN tools aren't connected in this session, so this direction is based on the existing app and the rules below, not on compared real websites.

## Color

Dark surfaces, one blue for actions, one teal for accents and highlights.

| Token | Value | Role |
| --- | --- | --- |
| `--color-bg` | `#222639` | Page background |
| `--color-bg-deep` | `#1a1d2e` | Bottom of page gradient, footer |
| `--color-surface` | `rgba(34, 38, 57, 0.8)` | Cards and steps |
| `--color-border` | `#2e3354` | Card and section borders |
| `--color-border-strong` | `#3a3d60` | Secondary button border |
| `--color-text` | `#e6e9ff` | Headings and body text |
| `--color-text-muted` | `#aab2d8` | Supporting copy (about 7:1 on bg) |
| `--color-text-subtle` | `#8a92bd` | Footer and captions (about 4.7:1 on bg) |
| `--color-primary` | `#3559d4` | Primary buttons with white text (5.8:1) |
| `--color-primary-hover` | `#4a6fe0` | Primary button hover |
| `--color-primary-accent` | `#426dea` | Blue highlights and focus-adjacent accents |
| `--color-accent` | `#42eacb` | Teal icons, links on hover, gradient end |
| `--color-focus` | `#42eacb` | Keyboard focus ring (2px, 3px offset) |

Brand gradient for the headline only: `#8fb0ff` to `#42eacb`. No other gradient text.

Primary button text is white on `--color-primary`. `#426dea` alone gives only 4.2:1 with white text, so buttons use the darker blue.

## Typography

- Family: Roboto (already loaded in `index.html`), with system sans-serif fallbacks.
- Weights in use: 400 body, 500 buttons and nav, 600 section titles, 700 brand and hero.

| Step | Size | Line height | Use |
| --- | --- | --- | --- |
| Display | `clamp(40px, 6vw, 64px)` | 1.1 | Hero headline |
| H2 | 28px | 1.2 | Section titles |
| H3 | 17px | 1.3 | Card titles |
| Lead | `clamp(16px, 2vw, 20px)` | 1.6 | Hero subtitle |
| Body | 16px | 1.6 | Paragraphs |
| Small | 14px | 1.6 | Card copy, footer |
| Caption | 13px | 1.5 | Footer legal line |

Body text stays 16px or larger on desktop; card copy may use 14px.

## Spacing

Base unit 8px, with 4px steps for tight spacing.

- Content width: 1080px, with 24px side padding.
- Section padding: 40px top and bottom on desktop, 32px on mobile.
- Card padding: 24px. Grid gap: 18px.

## Shape and depth

- Radius: 14px for cards and steps, 999px for buttons and pills, 8px for the logo mark.
- Shadow: primary button only, `0 8px 24px rgba(66, 109, 234, 0.35)`. Cards use a border, not a shadow.

## Components

- **Primary button**: `--color-primary` background, white text, 14px 28px padding. Hover lifts 1px and brightens to `--color-primary-hover`. Focus ring in `--color-focus`.
- **Secondary button**: transparent, `--color-border-strong` border, `--color-text` label. Hover uses the teal accent.
- **Text link**: `--color-text-muted`, teal on hover and focus.
- **Card**: surface background, 1px border, 14px radius, 24px padding. Hover moves the border to teal and lifts 2px.
- **Step**: same as a card, with a numbered blue circle.
- **Navigation**: logo left, links right, sticky on scroll (optional).
- **Footer**: `--color-bg-deep`, muted links, a one-line legal row.

Every interactive element has a visible focus state: 2px `--color-focus` outline, 3px offset.

## Imagery and icons

- Icons: Material Icons (MUI icons package already installed), outlined style, teal color, 30px in cards.
- Product imagery: real screenshots or a short screen recording of the office, framed with the surface border and 14px radius. Until supplied, marked placeholders are used, never mock-ups presented as the real product.
- No stock photos, no emoji as icons, no testimonial avatars without real people.

## Motion

- Hover and focus transitions 150ms. No autoplay motion. Respect `prefers-reduced-motion` by disabling the hover lift.

## Dark mode

The site is dark only. The app has no light theme, so there is no toggle. Dark mode checks are not applicable.
