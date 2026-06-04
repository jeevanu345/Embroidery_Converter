---
name: Industrial Craft
colors:
  surface: '#101010'
  surface-dim: '#131313'
  surface-bright: '#3a3939'
  surface-container-lowest: '#0e0e0e'
  surface-container-low: '#1c1b1b'
  surface-container: '#201f1f'
  surface-container-high: '#2a2a2a'
  surface-container-highest: '#353534'
  on-surface: '#e5e2e1'
  on-surface-variant: '#d8c3ad'
  inverse-surface: '#e5e2e1'
  inverse-on-surface: '#313030'
  outline: '#a08e7a'
  outline-variant: '#534434'
  surface-tint: '#ffb95f'
  primary: '#ffc174'
  on-primary: '#472a00'
  primary-container: '#f59e0b'
  on-primary-container: '#613b00'
  inverse-primary: '#855300'
  secondary: '#c8c6c5'
  on-secondary: '#313030'
  secondary-container: '#4a4949'
  on-secondary-container: '#bab8b7'
  tertiary: '#8fd5ff'
  on-tertiary: '#00344a'
  tertiary-container: '#1abdff'
  on-tertiary-container: '#004966'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#ffddb8'
  primary-fixed-dim: '#ffb95f'
  on-primary-fixed: '#2a1700'
  on-primary-fixed-variant: '#653e00'
  secondary-fixed: '#e5e2e1'
  secondary-fixed-dim: '#c8c6c5'
  on-secondary-fixed: '#1c1b1b'
  on-secondary-fixed-variant: '#474646'
  tertiary-fixed: '#c5e7ff'
  tertiary-fixed-dim: '#7fd0ff'
  on-tertiary-fixed: '#001e2d'
  on-tertiary-fixed-variant: '#004c6a'
  background: '#131313'
  on-background: '#e5e2e1'
  surface-variant: '#353534'
  bg: '#080808'
  elevated: '#181818'
  overlay: '#202020'
  border-subtle: '#1e1e1e'
  border-mid: '#2a2a2a'
  border-heavy: '#3a3a3a'
  text-primary: '#f0f0f0'
  text-secondary: '#8a8a8a'
  text-tertiary: '#555555'
  accent-light: '#fbbf24'
  accent-dark: '#d97706'
  accent-muted: '#f59e0b1a'
  accent-subtle: '#f59e0b33'
  success: '#16a34a'
  success-muted: '#16a34a1a'
  danger: '#dc2626'
  danger-muted: '#dc26261a'
  warning: '#d97706'
  warning-muted: '#d977061a'
  info: '#2563eb'
  info-muted: '#2563eb1a'
typography:
  display:
    fontFamily: Syne
    fontSize: 96px
    fontWeight: '800'
    lineHeight: '1.2'
    letterSpacing: -0.03em
  hero-headline:
    fontFamily: Syne
    fontSize: 64px
    fontWeight: '800'
    lineHeight: '1.2'
    letterSpacing: -0.03em
  hero-subheading:
    fontFamily: Syne
    fontSize: 44px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.01em
  page-title:
    fontFamily: Syne
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.01em
  section-heading:
    fontFamily: Syne
    fontSize: 25px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.01em
  card-title:
    fontFamily: Geist
    fontSize: 20px
    fontWeight: '500'
    lineHeight: '1.6'
  body-lg:
    fontFamily: Geist
    fontSize: 17px
    fontWeight: '400'
    lineHeight: '1.6'
  body-base:
    fontFamily: Geist
    fontSize: 15px
    fontWeight: '400'
    lineHeight: '1.6'
  ui-secondary:
    fontFamily: Geist
    fontSize: 13px
    fontWeight: '500'
    lineHeight: '1.0'
  label-mono:
    fontFamily: JetBrains Mono
    fontSize: 11px
    fontWeight: '500'
    lineHeight: '1.0'
    letterSpacing: 0.06em
  data-mono:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: '400'
    lineHeight: '1.0'
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  micro: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  2xl: 32px
  3xl: 48px
  4xl: 64px
  5xl: 96px
  6xl: 128px
---

DESIGN.md — Embroidery AI SaaS UI Design Specification
Design Direction
Industrial-precision meets craft. The product sits at the intersection of machine intelligence and textile art. The visual language borrows from high-end industrial software (Figma, Linear, Raycast) but adds warmth through amber accents and subtle textile-inspired textures. The result feels like a tool built for serious creators — not a toy, not bloatware. Every element earns its place.
The guiding principle: brutal clarity with earned warmth. Dark backgrounds, tight grids, deliberate whitespace, and amber as the single point of color tension.
Typography
Primary display: Syne (Google Fonts) — weights 700 and 800. Used for headings, hero text, and page titles. Has a geometric tension that echoes machine precision.
Body and UI: Geist (Vercel's typeface, available via fontsource or CDN) — weights 400 and 500. Clean, legible, designed for dense UIs.
Monospace: JetBrains Mono — weights 400 and 500. Used for stitch counts, file sizes, hex codes, and all numeric data. Adds a technical character that reinforces the machine aesthetic.
Font size scale (rem, base 16px):
xs: 0.6875rem (11px) — labels, captions
sm: 0.8125rem (13px) — secondary UI, badges
base: 0.9375rem (15px) — body text
lg: 1.0625rem (17px) — emphasized body
xl: 1.25rem (20px) — card titles
2xl: 1.5625rem (25px) — section headings
3xl: 2rem (32px) — page titles
4xl: 2.75rem (44px) — hero subheading
5xl: 4rem (64px) — hero headline (desktop)
6xl: 6rem (96px) — display only
Line heights: 1.2 for headings, 1.6 for body, 1.0 for labels and badges. Letter spacing: -0.03em for display sizes, -0.01em for headings, 0 for body, +0.06em for uppercase labels.
Color System
All values as CSS custom properties on :root.
--color-bg:           #080808;   /* Page background — near black */
--color-surface:      #101010;   /* Card and panel base */
--color-elevated:     #181818;   /* Elevated surfaces, dropdowns */
--color-overlay:      #202020;   /* Highest elevation, tooltips */

--color-border:       #1e1e1e;   /* Subtle borders */
--color-border-mid:   #2a2a2a;   /* Standard borders */
--color-border-heavy: #3a3a3a;   /* Emphasis borders */

--color-text-primary: #f0f0f0;   /* Headlines and primary content */
--color-text-secondary: #8a8a8a; /* Secondary content */
--color-text-tertiary: #555555;  /* Disabled, placeholders */

--color-accent:       #f59e0b;   /* Amber — primary accent */
--color-accent-light: #fbbf24;   /* Lighter amber for hover */
--color-accent-dark:  #d97706;   /* Darker amber for pressed */
--color-accent-muted: #f59e0b1a; /* Amber at 10% opacity for backgrounds */
--color-accent-subtle:#f59e0b33; /* Amber at 20% for borders */

--color-success:      #16a34a;
--color-success-muted:#16a34a1a;
--color-danger:       #dc2626;
--color-danger-muted: #dc26261a;
--color-warning:      #d97706;
--color-warning-muted:#d977061a;
--color-info:         #2563eb;
--color-info-muted:   #2563eb1a;

--color-processing:   #f59e0b;   /* Same as accent — pulsing for in-progress states */

Spacing System
Base unit: 4px. All spacing is a multiple of this unit.
4px  — micro gap (icon padding, tight labels)
8px  — xs (badge padding, inline gaps)
12px — sm (button padding vertical)
16px — md (button padding horizontal, card padding)
20px — lg (section internal padding)
24px — xl (card padding)
32px — 2xl (section gap)
48px — 3xl (section padding)
64px — 4xl (large section gap)
96px — 5xl (page section padding)
128px— 6xl (hero top padding)

Border Radius
2px — Inputs, badges, code blocks (sharp, industrial)
4px — Buttons, small cards
6px — Standard cards, panels
8px — Modals, dropdowns
12px — Feature cards on landing page
9999px — Pills only (plan badges, status pills)
Do not use rounded-xl or rounded-2xl on functional UI elements. Roundness is reserved for decorative elements only.
Shadows and Depth
--shadow-sm:  0 1px 2px rgba(0,0,0,0.5);
--shadow-md:  0 4px 12px rgba(0,0,0,0.6), 0 1px 3px rgba(0,0,0,0.4);
--shadow-lg:  0 12px 32px rgba(0,0,0,0.7), 0 2px 8px rgba(0,0,0,0.5);
--shadow-accent: 0 0 0 1px var(--color-accent-subtle), 0 4px 20px rgba(245,158,11,0.15);

Use shadow-accent on focused inputs and active states to create an amber glow effect.
Motion
Transitions use a consistent easing curve: cubic-bezier(0.16, 1, 0.3, 1) — fast out, smooth settle.
Duration scale:
100ms — micro (hover color changes)
150ms — fast (button states)
200ms — standard (panel appears, badge changes)
300ms — moderate (modal entry, drawer slide)
500ms — slow (page transitions, progress bar fill)
800ms — deliberate (hero animations, SSE progress)

Component Specifications
Button
Anatomy: [optional icon] [label]
Sizes:
sm: height 28px, px-3, text-xs, gap-1.5
md: height 34px, px-4, text-sm, gap-2 (default)
lg: height 42px, px-6, text-base, gap-2.5
Variants:
primary — amber background
background: var(--color-accent)
color: #000000
font-weight: 600
secondary — bordered surface
background: var(--color-elevated)
color: var(--color-text-primary)
border: 1px solid var(--color-border-mid)
ghost — transparent
background: transparent
color: var(--color-text-secondary)
danger
background: var(--color-danger-muted)
color: var(--color-danger)
border: 1px solid var(--color-danger)

Input
Height: 36px (md), 30px (sm), 42px (lg)
background: var(--color-surface)
border: 1px solid var(--color-border-mid)
border-radius: 2px
color: var(--color-text-primary)
focus:
  outline: none
  border-color: var(--color-accent)
  box-shadow: 0 0 0 3px rgba(245,158,11,0.12)

Badge
Height: 20px, px-2, text-xs (11px), border-radius 9999px, font-weight 500.
Status variants:
pending: background #1e1e1e, color #6b7280, border 1px solid #2a2a2a
complete: background #052e16, color #4ade80, border 1px solid #16a34a44
processing: background #451a03, color #f59e0b, border 1px solid #f59e0b44

Modal
Backdrop: rgba(0,0,0,0.75) with backdrop-filter: blur(8px). Panel: background var(--color-surface), border 1px solid var(--color-border-mid), border-radius 8px, shadow-lg.

ProgressBar
Height: 4px (slim), 8px (standard). Background: var(--color-border). Fill: var(--color-accent).

Layout System
Sidebar
Width: 240px fixed on desktop.
Background: var(--color-surface). Right border: 1px solid var(--color-border).
TopBar
Height: 52px. Background: var(--color-surface). Border-bottom: 1px solid var(--color-border).
DashboardLayout
Sidebar + Main Content Area with TopBar and Page Content.
Main content max-width: 1200px.