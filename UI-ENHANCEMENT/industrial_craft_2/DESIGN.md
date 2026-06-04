---
name: Industrial Craft
colors:
  surface: '#131313'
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
  on-secondary: '#303030'
  secondary-container: '#474746'
  on-secondary-container: '#b7b5b4'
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
  on-secondary-fixed: '#1b1b1c'
  on-secondary-fixed-variant: '#474746'
  tertiary-fixed: '#c5e7ff'
  tertiary-fixed-dim: '#7fd0ff'
  on-tertiary-fixed: '#001e2d'
  on-tertiary-fixed-variant: '#004c6a'
  background: '#131313'
  on-background: '#e5e2e1'
  surface-variant: '#353534'
typography:
  headline-lg:
    fontFamily: Syne
    fontSize: 40px
    fontWeight: '700'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Syne
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.2'
  body-lg:
    fontFamily: Geist
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
  body-sm:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
  data-label:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: '1.0'
    letterSpacing: 0.05em
  code-sm:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: '400'
    lineHeight: '1.4'
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 48px
  gutter: 16px
  margin-mobile: 16px
  margin-desktop: 32px
---

## Brand & Style
This design system embodies a high-precision, technical aesthetic tailored for engineering and creative production environments. The personality is utilitarian, architectural, and unapologetically functional.

The visual style is a blend of **Minimalism** and **Modern Industrialism**. It prioritizes structural clarity through strict grid adherence, monospaced data visualization, and a "form follows function" philosophy. The UI avoids unnecessary decoration, using subtle tonal shifts and sharp geometric shapes to define hierarchy. The emotional response is one of reliability, focus, and professional mastery.

## Colors
The palette is centered around a high-visibility Amber accent against a dual-theme monochrome foundation. 

- **Dark Mode (Default):** Utilizes deep, "near-black" surfaces to minimize eye strain and highlight technical data. Borders are kept extremely subtle to allow the layout to breathe without heavy visual separation.
- **Light Mode:** Shifts to a soft, architectural white. Contrast is maintained through cool gray borders that provide structure without the harshness of pure black lines.
- **Amber (#f59e0b):** Reserved strictly for primary actions, critical statuses, and interactive highlights. It should be used sparingly to maintain its "caution/signal" impact.

## Typography
The typographic hierarchy uses three distinct typefaces to categorize information:

1.  **Syne:** Used for headlines. Its expressive, geometric structure adds a "crafted" character to the technical environment.
2.  **Geist:** The primary workhorse for UI labels, body text, and general navigation. It provides a clean, neutral, and highly legible experience.
3.  **JetBrains Mono:** Dedicated to data, status indicators, and technical values. Its fixed-width nature ensures that numerical data is easy to scan and compare.

**Scaling:** For mobile devices, `headline-lg` should scale down to 32px to ensure readability and prevent excessive wrapping.

## Layout & Spacing
The system follows a strict **4px baseline grid**. Layouts should prioritize a **Fixed Grid** approach for desktop dashboards (max-width: 1440px) to ensure technical data remains centered and legible.

- **Desktop:** 12-column grid with 16px gutters.
- **Tablet:** 8-column grid with 16px gutters.
- **Mobile:** 4-column grid with 12px gutters.

Spacing should be used to create clear functional groupings. Use `md (16px)` for internal component spacing and `xl (48px)` for major section transitions.

## Elevation & Depth
This system eschews traditional shadows in favor of **Tonal Layers** and **Subtle Outlines**. 

Depth is communicated through "stacking" surfaces. In Dark Mode, a container sitting "above" the background will use a slightly lighter gray (#121212) rather than a shadow. In Light Mode, it uses a pure white surface against the soft gray background.

When a temporary overlay (like a modal) is required, a minimal, low-opacity ambient shadow (10% opacity black) may be used to provide enough contrast against the primary surface.

## Shapes
The shape language is "Industrial Sharp." While the variable is set to 0, specific components use micro-radii to prevent an "unfinished" digital look:

- **Inputs & Fields:** 2px border radius.
- **Buttons & Main Containers:** 4px border radius.
- **Data Tags/Chips:** 0px (Sharp corners).

This creates a rigid, structured appearance that reinforces the technical nature of the system.

## Components

### Theme Toggle
The theme toggle is a critical high-interaction component.
- **Visuals:** A ghost icon button or a sliding pill.
- **Icons:** Use a custom "Sun" and "Moon" icon set in a 1.5px stroke weight.
- **Animation:** Use a `200ms ease-in-out` transition for color shifts and icon rotation.
- **Placement:** Top-right utility bar or fixed bottom-left corner.

### Buttons
- **Primary:** Solid Amber (#f59e0b) with #080808 text. 4px radius. No shadow.
- **Secondary:** Ghost style with `border_subtle`. Text matches `text_primary`.
- **Tertiary:** Text-only with JetBrains Mono for a "terminal" feel.

### Input Fields
- **Style:** 2px radius. Inset appearance.
- **Focus State:** 1px solid Amber border. No glow/outer shadow.

### Cards & Containers
- **Style:** Use `surface_secondary` for the background. 4px radius. 1px solid `border_subtle`.

### Data Displays
- All numerical values must use **JetBrains Mono**. Use tabular figures to ensure numbers align vertically in lists.