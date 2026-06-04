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
Framer Motion variants to define globally:
export const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } }
}

export const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.3 } }
}

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.25, ease: [0.16, 1, 0.3, 1] } }
}

export const stagger = {
  visible: { transition: { staggerChildren: 0.07 } }
}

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
letter-spacing: -0.01em
border: 1px solid transparent
hover: background var(--color-accent-light), scale(1.01)
active: background var(--color-accent-dark), scale(0.99)
disabled: opacity 0.35, cursor not-allowed
loading: show 14px spinner inline, keep label visible

secondary — bordered surface
background: var(--color-elevated)
color: var(--color-text-primary)
border: 1px solid var(--color-border-mid)
hover: border-color var(--color-border-heavy), background var(--color-overlay)

ghost — transparent
background: transparent
color: var(--color-text-secondary)
border: 1px solid transparent
hover: background var(--color-elevated), color var(--color-text-primary)

danger
background: var(--color-danger-muted)
color: var(--color-danger)
border: 1px solid var(--color-danger)
hover: background var(--color-danger), color #ffffff

All buttons: border-radius: 4px, font-family: Geist, transition 150ms.
Input
Height: 36px (md), 30px (sm), 42px (lg)
background: var(--color-surface)
border: 1px solid var(--color-border-mid)
border-radius: 2px
color: var(--color-text-primary)
font-size: 0.9375rem
padding: 0 12px

focus:
  outline: none
  border-color: var(--color-accent)
  box-shadow: 0 0 0 3px rgba(245,158,11,0.12)

error:
  border-color: var(--color-danger)
  box-shadow: 0 0 0 3px rgba(220,38,38,0.10)

disabled:
  opacity: 0.5
  cursor: not-allowed

Label: text-xs, text-tertiary, uppercase, letter-spacing 0.06em, margin-bottom 6px. Helper text: text-xs, text-tertiary, margin-top 5px. Error text: text-xs, color danger, margin-top 5px.
Badge
Height: 20px, px-2, text-xs (11px), border-radius 9999px, font-weight 500.
Status variants:


pending: background #1e1e1e, color #6b7280, border 1px solid #2a2a2a

queued: background #1e3a5f, color #60a5fa, border 1px solid #2563eb44

processing: background #451a03, color #f59e0b, border 1px solid #f59e0b44 — add animation: pulse 2s infinite on background-color

complete: background #052e16, color #4ade80, border 1px solid #16a34a44

failed: background #450a0a, color #f87171, border 1px solid #dc262644

deleted: background #0a0a0a, color #374151, border 1px solid #1e1e1e
Plan variants:


free: color #6b7280, border #2a2a2a

starter: color #60a5fa, border #2563eb44

pro: color #f59e0b, border #f59e0b44

enterprise: color #c084fc, border #9333ea44
Modal
Backdrop: rgba(0,0,0,0.75) with backdrop-filter: blur(8px). Panel: background var(--color-surface), border 1px solid var(--color-border-mid), border-radius 8px, shadow-lg. Max width: 480px (sm), 600px (md), 720px (lg). Padding: 24px. Header: title in text-xl Syne 700, close button top-right (ghost icon button 28px). Footer: right-aligned button row, gap-2.
Framer Motion: scaleIn variant on panel, fadeIn on backdrop.
ProgressBar
Height: 4px (slim), 8px (standard). Background: var(--color-border). Fill: var(--color-accent). Border-radius: 9999px on both track and fill. Transition on width: 500ms cubic-bezier(0.16,1,0.3,1).
For the active processing state, add an animated shimmer on top of the fill:
&::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.2) 50%, transparent 100%);
  animation: shimmer 1.5s infinite;
}
@keyframes shimmer {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(100%); }
}

Spinner
SVG, 16px (sm), 20px (md), 28px (lg). Stroke: currentColor. Stroke-width: 2. animation: spin 700ms linear infinite. One quarter arc only (not full circle) — feels faster.
Tooltip
Trigger: hover or focus (keyboard accessible). Panel: background var(--color-overlay), border 1px solid var(--color-border-mid), border-radius 4px, padding 5px 8px, text-xs, shadow-md. Arrow: 5px CSS triangle. Animation: fadeIn 100ms. Max-width: 200px. Appears after 400ms delay to avoid flickering.
Layout System
Sidebar
Width: 240px fixed on desktop. On mobile: 0px default, slides in as drawer (300ms transform ease).
Background: var(--color-surface). Right border: 1px solid var(--color-border).
Sections from top to bottom:


Logo area — 56px height, px-4, border-bottom var(--color-border)

Navigation — flex-col, py-3, px-2, gap-0.5

Spacer — flex-1

User profile — 64px height, px-3, border-top var(--color-border)
Logo: "Emb" in Syne 800, amber accent, "roidery" in Syne 400, text-primary. Or use a custom SVG mark — a stylized stitch path.
Nav item anatomy: [icon 16px] [label], height 34px, px-3, border-radius 4px, text-sm.


Default: color text-secondary, background transparent

Hover: color text-primary, background var(--color-elevated)

Active: color var(--color-accent), background var(--color-accent-muted), border-left 2px solid var(--color-accent) (offset with negative margin to avoid layout shift)
Nav sections: group related items with an uppercase xs label (text-tertiary, letter-spacing 0.06em) — "Workspace", "Account".
Collapse button: bottom of nav section, icon-only, rotates arrow icon.
User profile bottom: avatar circle (32px, initials in text-xs, background based on hash of user name), name in text-sm, plan badge.
TopBar
Height: 52px. Background: var(--color-surface). Border-bottom: 1px solid var(--color-border). Padding: 0 20px. Left: page title in text-xl Syne 700. Right: quota meter + user dropdown.
Quota meter in topbar (compact):
[n / limit jobs]  [thin 80px progress bar]

Text in text-xs mono. Bar height 3px, amber fill. If >80% full: bar turns warning amber. If 100%: bar turns danger red.
User dropdown: 32px avatar circle, chevron icon. On click: dropdown panel (shadow-lg, border, 180px wide) with: user name (text-sm, font-medium), email (text-xs, text-tertiary), divider, Settings link, Billing link, divider, Sign Out (text danger on hover). Framer Motion: slideDown 150ms.
DashboardLayout
┌─────────────────────────────────────────────────────┐
│  Sidebar (240px fixed)  │  Main Content Area        │
│                         │  ┌───────────────────┐   │
│  [Logo]                 │  │  TopBar (52px)    │   │
│                         │  └───────────────────┘   │
│  [Nav Items]            │                           │
│                         │  [Page Content]           │
│                         │  padding: 32px            │
│  [User Profile]         │                           │
└─────────────────────────────────────────────────────┘

Main content max-width: 1200px, centered within the content area (not including sidebar).
Page Specifications
Landing Page
Do not use the dashboard layout. Full-width page.
Navigation (fixed top): Height 60px. Background: rgba(8,8,8,0.85) with backdrop-filter blur(12px). Border-bottom 1px solid var(--color-border) only on scroll (JS scroll listener adds class). Logo left. Nav links center (hidden mobile): "Features", "Pricing", "Docs". Right: "Sign In" ghost button + "Start Free" primary button.
Hero Section: Min-height: 100vh. Centered vertically and horizontally. Background: var(--color-bg) with an SVG layer beneath — a grid of faint intersecting lines (like graph paper, 40px grid, stroke #1a1a1a, 1px) that gives a technical textile feel.
Additionally, place an animated SVG thread path: a single continuous meandering bezier curve, stroke var(--color-accent) at 15% opacity, stroke-width 1.5. Animate stroke-dashoffset from full length to 0 over 3 seconds on page load. This should trace a path across roughly 60% of the hero width. The path should look like a single thread being drawn by a needle — not arbitrary, but purposeful.
Content layout: centered, max-width 800px.
Eyebrow label (appears first, 0.3s delay): uppercase, text-xs, letter-spacing 0.1em, color amber, border 1px solid amber subtle, border-radius 9999px, px-3 py-1. Text: "AI-Powered Embroidery Digitizing".
H1 (0.5s delay): Syne 800, 64px desktop / 40px mobile, color text-primary, line-height 1.1, letter-spacing -0.03em. Text: "Machine Embroidery," newline "Reimagined."
Subtext (0.7s delay): Geist 400, 18px, text-secondary, max-width 520px, line-height 1.6. Describe what the product does in 2 sentences.
CTA row (0.9s delay): gap-3, centered. Primary: "Start Digitizing Free" (large). Secondary: "Watch Demo" with a play icon (ghost, large).
Social proof line (1.1s delay): text-xs, text-tertiary. "Used by 2,400+ embroiderers. No credit card required."
All above elements use Framer Motion fadeUp variant with the stagger container.
Features Section: Padding: 96px top/bottom. Background: var(--color-bg).
Section header: centered, eyebrow + h2 in Syne 700 40px + subtext.
Feature grid: 3 columns desktop, 1 column mobile. Gap 1px (create a divider effect — set grid background to var(--color-border), each card background to var(--color-bg)).
Each feature card: padding 32px, no border-radius (butts up against divider gaps). Icon: 40px container, amber background at 10% opacity, amber icon (SVG, 20px). Border-radius 6px. Title: Syne 700, text-xl, margin-top 16px. Body: Geist 400, text-base, text-secondary, line-height 1.6, margin-top 8px.
Features:


"Upload Any Image" — supports PNG/JPEG logos, photos, or illustrations

"AI Segmentation" — SAM-powered region detection isolates every design element

"Instant DST Output" — industry-standard format compatible with all machines

"Stitch Intelligence" — automatically selects fill, satin, or run stitches per region

"Thread Color Planning" — auto-extracts palette and orders color changes

"Preview Before Download" — photorealistic stitch simulation preview
Show 6 cards in 3x2 grid on desktop.
How It Works Section: Padding: 96px top/bottom. Background: var(--color-surface).
Title centered. Then a 3-step horizontal flow layout desktop, vertical mobile.
Steps connected by a dashed line (1px, var(--color-border-heavy), dashed, positioned between step numbers).
Each step:


Step number: 40px circle, border 1px solid var(--color-border-heavy), Syne 700, text-xl, color text-secondary

Title: Syne 700, text-xl, margin-top 12px

Body: Geist 400, text-sm, text-secondary, line-height 1.6
Steps: "1. Upload" — "2. Digitize" — "3. Download"
Pricing Section: Padding: 96px top/bottom. Background: var(--color-bg).
Toggle: Monthly / Yearly (yearly shows 20% discount badge). Pill toggle styled in var(--color-elevated) with amber indicator that slides.
Plan grid: 4 columns desktop, 1 column mobile, gap 1px, same divider technique as features but on var(--color-surface) background.
Plan card anatomy (padding 32px):


Plan name: uppercase, text-xs, letter-spacing 0.08em, text-tertiary

Price: Syne 800, 48px, text-primary. "/mo" in text-sm text-secondary

Jobs/month: text-sm text-secondary, margin-top 4px

Divider: 1px solid var(--color-border), margin 20px 0

Feature list: text-sm, text-secondary, gap-2. Each item: checkmark icon (16px, amber for included, muted for not)

CTA button: full width, margin-top 24px
Pro plan card: amber border 1px solid var(--color-accent-subtle), background var(--color-accent-muted) blended over surface. Add "Most Popular" badge (amber) top-right absolute.
Plans: Free (3 jobs/mo), Starter ($19, 50 jobs/mo), Pro ($49, 200 jobs/mo — featured), Enterprise ($149, unlimited).
Footer: Background: var(--color-surface). Border-top 1px solid var(--color-border). Padding: 48px 0. 2-column: logo + tagline left. Links right: Product, Company, Legal columns. Bottom row: copyright left, social icons right (GitHub, Twitter — simple SVG icons).
Auth Pages (Login + Register)
No sidebar. Full page. Split layout on desktop:


Left 50%: decorative panel. Background: var(--color-surface). Shows a large abstract stitch path SVG — looping thread lines in amber at varying opacities. Centered product name in Syne 800, large. Subtle quote or tagline below in Geist 400, text-secondary.

Right 50%: form area. Vertically centered. Max-width 380px, centered horizontally within the right half.
Mobile: only the right (form) side, with logo at top.
Form container: no background card — form floats directly on the page background. This feels less "boxed in" and more refined.
Form header: "Welcome back" (Login) or "Create your account" (Register) in Syne 700, 28px. Subtext below in text-sm text-secondary.
Input spacing: gap-4 between fields. Labels above inputs. Password field: show/hide toggle (eye icon, ghost button, absolute right-side of input).
Register-only — password strength: Thin 3px bar below password input. Full width. Split into 3 segments with 2px gaps. Segments fill left to right: red (weak), amber (fair), green (strong). Animated fill via width transition. Label below: "Weak" / "Fair" / "Strong" in text-xs, matching color.
Primary button: full width. Loading state shows spinner inline.
Divider: "or continue with" — line on both sides, text-xs text-tertiary.
OAuth placeholder (not functional, visual only): GitHub button (ghost, full width, GitHub SVG icon).
Link to other auth page: "Don't have an account? Sign up" centered below button, text-sm.
Digitize Page
Three distinct states rendered in the same page component, transitioned via Framer Motion AnimatePresence.
State 1: Upload
Page title: "New Design" in Syne 700, 28px.
Layout: 2 columns on desktop (upload left, settings right). Single column mobile.
Left — Drop Zone:
┌─────────────────────────────────────────────────┐
│                                                 │
│          [upload icon 40px, amber]              │
│                                                 │
│       Drop your design here                     │
│                                                 │
│    PNG or JPEG  ·  Max 15MB                     │
│                                                 │
│         [Browse Files]  (ghost button)          │
│                                                 │
└─────────────────────────────────────────────────┘

Border: 2px dashed var(--color-border-mid). Border-radius 6px. Background: var(--color-surface). Height: 300px. Centered content.
On drag-over: border-color var(--color-accent), background var(--color-accent-muted), transition 150ms. Icon pulses (scale 1.1).
After file selected: drop zone shrinks to 80px height, showing thumbnail (64px, border-radius 4px) + filename (text-sm, truncated, max 200px) + file size (text-xs, text-tertiary, mono) + remove button (X icon, ghost, 20px). Or keep full size with centered preview image (object-contain, max height 240px). Choose the cleaner option based on design judgment.
Below drop zone: quota warning banner (only if >80% used). Amber background at 10%, amber border, amber warning icon, text explaining remaining jobs.
Right — Settings Panel: Container: var(--color-surface), border 1px solid var(--color-border), border-radius 6px, padding 20px.
Title: "Digitizing Settings" in text-sm Syne 600, margin-bottom 16px.
Settings accordion: single open at a time, but default to all visible (not collapsed) since there are few settings.
Each setting:


Label: text-xs uppercase letter-spacing 0.06em text-tertiary

Control below label
Fabric Type: styled select element. Height 36px. Appearance none. Chevron icon absolute right. Options: Cotton, Denim, Silk, Terry Cloth, Fleece, Leather, Cap.
Stitch Density: custom range slider. Track height 3px, background var(--color-border-mid). Thumb: 16px circle, amber background, border 2px solid var(--color-bg), box-shadow 0 0 0 2px amber. Value display: right-aligned mono text-sm. Range: 3.0 to 6.0, step 0.1.
Max Colors: same slider style. Range: 1 to 16, step 1. Show small color dot row below as preview (up to 16 dots, current count filled amber, rest gray).
Pull Compensation: slider. Range 0.0 to 0.5, step 0.05. Unit label "mm" after value.
Underlay: toggle switch. Amber when on. 40px wide, 22px tall. Circle slides with spring animation (Framer Motion).
Bottom of settings: "Digitize Now" primary button, full width, large size. Disabled + tooltip explaining why if no file selected.
State 2: Processing
AnimatePresence exit: current state fades out. New state fades up.
Layout: single centered column, max-width 600px.
Image preview: original uploaded image shown at top, 200px height, object-contain, border-radius 4px, opacity 0.6 (receding to background).
Stage indicator: below image. Shows current stage name in Syne 700, 22px. Animates text change with a fade+slide.
Progress bar: standard height 8px, full width, amber fill, shimmer animation when active.
Percentage: mono text-4xl Syne 700, amber color. Transitions with a number odometer effect (CSS clip with position animation on digit change — or just transition opacity + translate on value update).
Stage timeline: horizontal list of all stages with status icons.
[check] Preprocessing  [check] Segmenting  [spinner] Classifying  [dot] Stitch Gen  [dot] Optimizing  [dot] DST Write

Completed stages: checkmark icon (green, 14px). Current: amber spinner (14px). Pending: dot (gray, 8px). Text below each icon: text-xs, text-tertiary, truncated.
Log feed: below stage timeline. Scrollable area, max-height 120px, overflow-y auto. Each entry: mono text-xs, text-tertiary, line-height 1.6. Newest entries at bottom, auto-scroll. Faint border-top var(--color-border).
Cancel button: ghost, small, centered below log feed. "Cancel Job" with X icon.
State 3: Complete
AnimatePresence transition from processing to complete: celebration micro-animation — the amber accent color briefly radiates outward from the progress bar (CSS keyframe, opacity 0 to 0.3 to 0, scale 1 to 1.05 to 1, 600ms).
Preview image: full width, max-height 400px, object-contain, border-radius 4px, border 1px solid var(--color-border).
Stats row: 4 stats displayed horizontally (2x2 on mobile). Each stat:
┌──────────────┐
│ 12,847       │  ← Syne 700, 24px, mono, text-primary
│ Total Stitches│  ← text-xs, text-tertiary, uppercase, letter-spacing
└──────────────┘

Stats: Total Stitches, Thread Colors, Est. Sew Time, Processing Time. Dividers between stats: 1px vertical line, var(--color-border).
Thread colors section: below stats, label "Thread Colors" in text-xs uppercase. Color swatch list: horizontal flex-wrap. Each swatch: 24px circle (background = thread color), tooltip on hover showing hex + name. Swatch circles have 2px border matching their color at 50% opacity.
Download button: large, primary, full width. "Download DST File" with download icon. On click: amber pulse on button while URL fetches, then triggers download.
Secondary action: "Digitize Another Design" ghost button below download. Clears state back to State 1 with AnimatePresence.
Feedback section: card below with 5-star rating (stars, 24px each, amber filled vs gray outline). Below stars: textarea (text-sm, 4 rows, dark styled). "Submit Feedback" small primary button right-aligned.
Jobs Page
Page header row: "Job History" title left. Stats right: "X total, Y complete" in text-sm text-secondary.
Filter bar: below header, margin-bottom 20px. Horizontal row:


Status filter: styled button group (All / Queued / Processing / Complete / Failed) — pill buttons, active = amber background, inactive = elevated background.

Sort: small select dropdown right-aligned.
Job grid: CSS grid, 1 col (mobile) → 2 col (640px) → 3 col (1024px). Gap 12px.
JobCard: Container: background var(--color-surface), border 1px solid var(--color-border), border-radius 6px, overflow hidden. Hover: border-color var(--color-border-heavy), transform translateY(-1px), transition 150ms.
Preview area: 160px height. Background var(--color-elevated). Image (object-cover) if preview exists. Else: centered status icon (40px, color matching status). Processing cards: amber border-top 2px with pulse animation.
Info section: padding 12px. Row 1: filename (text-sm, font-medium, truncate) + status badge (right-aligned). Row 2: stitch count (mono text-xs, text-tertiary) + date (text-xs, text-tertiary, right-aligned).
Action row: border-top 1px solid var(--color-border), padding 8px 12px. Horizontal flex. Download icon button (complete only, amber icon). View details link (text-xs, text-secondary, flex-1). Delete icon button (danger on hover, right-aligned).
Loading skeleton: 6 cards. Gray shimmer animation on preview area, title bar, stat row.
Empty state: centered illustration (SVG of a needle and thread, simple line art in text-tertiary), heading "No designs yet", subtext, CTA button.
Sentinel div at bottom for infinite scroll intersection observer.
Settings Page
Two-panel layout on desktop: nav tabs left (160px), content right.
Tabs: vertical list. Text-sm, height 34px, px-3, border-radius 4px. Active: amber text + amber left border. Inactive: text-secondary, hover text-primary.
Tab options: "Profile", "Password", "Danger Zone".
Content panel: max-width 480px.
Profile tab: "Full Name" input + "Email" input (readonly, text-tertiary, cursor not-allowed). Save button right-aligned.
Password tab: Three inputs stacked: Current Password, New Password, Confirm New Password. Password strength bar on New Password input. Save button.
Danger Zone tab: Red-bordered card (border 1px solid rgba(220,38,38,0.3), background rgba(220,38,38,0.05)). Title "Delete Account" in text-danger. Description text. "Delete My Account" danger button. On click: confirmation modal. Modal body: "Type DELETE to confirm". Input that enables confirm button only when value === "DELETE" exactly.
Billing Page
Current Plan card: at top, full width. Background var(--color-surface), border 1px solid var(--color-border), border-radius 6px, padding 24px. Left: Plan name in Syne 700 24px + plan badge. Below: usage bar with label "X of Y jobs used this month. Resets [date]." Right: "Manage Subscription" secondary button (if subscribed) or "Upgrade" primary button (if free).
Usage bar: same style as ProgressBar, full width, height 6px. Label row above: "X jobs" left, "Y limit" right, text-xs mono text-tertiary.
Plan grid: below current plan card. 4 columns desktop, single column mobile. Same divider grid technique as landing page pricing section. Match the exact same card structure.
Billing History: card at bottom. Title "Billing History". Table: Date | Description | Amount | Status | Invoice. Table header: text-xs uppercase letter-spacing text-tertiary. Row dividers 1px var(--color-border). Row hover: background var(--color-elevated). Status badge. Invoice link (ghost icon button, download icon). Empty state: "No billing history" in text-sm text-secondary, centered.
Specific Animation Details
Sidebar nav active indicator: When navigating between routes, the amber left-border indicator should animate its vertical position using Framer Motion layoutId="nav-indicator". This creates a smooth sliding effect as the active state moves between items.
Processing state percentage counter: Number transitions should feel weighted. Use a spring animation (Framer Motion useSpring on the number value, stiffness 100, damping 30). The number "bounces" to its final value rather than linearly incrementing.
Job card status transitions: When a job's status changes (SSE update), the badge should animate from old to new: fade out old badge, fade in new badge with a 150ms delay. Use React Query's select to derive status, AnimatePresence on the badge.
Drop zone drag state: On dragenter, the dashed border should animate to solid and the border-color should transition to amber over 150ms. The internal icon should scale to 1.15 with a spring (stiffness 400, damping 20). This creates a "magnetic pull" feeling.
Page transitions: Wrap all <Outlet /> in <AnimatePresence mode="wait">. Each page component wraps its content in a motion.div with the fadeUp variant. This ensures clean exits before enters.
Stitch count stat: On page load of complete state, animate the stitch count from 0 to its real value over 800ms using a linear easing (not spring — should feel like a machine counting). Use useCountUp custom hook.
Tailwind Class Conventions
Map the design tokens to Tailwind via tailwind.config.ts extend:
extend: {
  colors: {
    bg: '#080808',
    surface: '#101010',
    elevated: '#181818',
    overlay: '#202020',
    accent: {
      DEFAULT: '#f59e0b',
      light: '#fbbf24',
      dark: '#d97706',
      muted: 'rgba(245,158,11,0.10)',
      subtle: 'rgba(245,158,11,0.20)',
    },
    border: {
      subtle: '#1e1e1e',
      DEFAULT: '#2a2a2a',
      heavy: '#3a3a3a',
    },
    text: {
      primary: '#f0f0f0',
      secondary: '#8a8a8a',
      tertiary: '#555555',
    },
  },
  fontFamily: {
    display: ['Syne', 'sans-serif'],
    body: ['Geist', 'sans-serif'],
    mono: ['"JetBrains Mono"', 'monospace'],
  },
  borderRadius: {
    DEFAULT: '4px',
    sm: '2px',
    md: '6px',
    lg: '8px',
    xl: '12px',
  },
  boxShadow: {
    sm: '0 1px 2px rgba(0,0,0,0.5)',
    md: '0 4px 12px rgba(0,0,0,0.6), 0 1px 3px rgba(0,0,0,0.4)',
    lg: '0 12px 32px rgba(0,0,0,0.7), 0 2px 8px rgba(0,0,0,0.5)',
    accent: '0 0 0 1px rgba(245,158,11,0.2), 0 4px 20px rgba(245,158,11,0.15)',
  },
  animation: {
    shimmer: 'shimmer 1.5s infinite',
    pulse: 'pulse 2s cubic-bezier(0.4,0,0.6,1) infinite',
    spin: 'spin 700ms linear infinite',
  },
}

Always use dark mode as default (set class="dark" on <html> and never toggle — design is dark-only). Dark mode strategy: 'class' in config. Apply dark bg on body: bg-bg text-text-primary font-body.
Accessibility Requirements


All interactive elements must have visible focus states. Use amber ring: focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg

Color is never the sole indicator. Status badges include an icon. Error states include text. Processing states include a text label.

All images have alt text. Decorative SVGs use aria-hidden="true".

Form inputs have associated labels (not placeholder-only). Errors announced via aria-describedby.

Modal traps focus and closes on Escape.

Progress bar uses role="progressbar" with aria-valuenow, aria-valuemin, aria-valuemax.

Sidebar navigation uses <nav aria-label="Main navigation">. Active item: aria-current="page".

Skip to main content link (visually hidden, appears on focus) at top of every page.
File Organization for Components
src/components/ui/
  Button.tsx
  Input.tsx
  Badge.tsx
  Modal.tsx
  Tooltip.tsx
  ProgressBar.tsx
  Spinner.tsx
  Toggle.tsx
  Select.tsx
  Slider.tsx

src/components/layout/
  Sidebar.tsx
  TopBar.tsx
  DashboardLayout.tsx
  AuthLayout.tsx

src/components/upload/
  DropZone.tsx
  ImagePreview.tsx
  SettingsPanel.tsx
  QuotaWarning.tsx

src/components/jobs/
  JobCard.tsx
  JobGrid.tsx
  StatusBadge.tsx
  ThreadSwatch.tsx
  JobSkeleton.tsx

src/components/billing/
  PlanCard.tsx
  QuotaMeter.tsx
  UsageBar.tsx

src/components/digitize/
  UploadState.tsx
  ProcessingState.tsx
  CompleteState.tsx
  StageTimeline.tsx
  LogFeed.tsx
  StitchStats.tsx

src/utils/
  animations.ts   — all Framer Motion variants
  format.ts       — formatStitchCount, formatFileSize, formatSewTime, formatRelativeDate
  colors.ts       — getStatusColor, getStatusIcon, hashStringToColor (for avatar)

Critical Implementation Notes


Never use <form> tags. Use div with onClick handlers on buttons.

All API data is fetched via React Query. Loading states always show skeletons, never spinners alone (skeleton is always preferable for content areas).

The sidebar must not re-render on route changes. It is mounted once above the <Outlet />.

SSE connection in DigitizePage must be cleaned up on unmount and on state reset. Use the useSSE hook which handles this.

Thread color swatches must be rendered accurately using the actual RGB values from the API response thread_colors field.

Stitch count must always be formatted with commas: 12,847 not 12847. Use formatStitchCount utility.

All date displays use relative time ("2 hours ago") with the full absolute date in a tooltip.

All download triggers must go through the presigned URL endpoint, not direct MinIO URLs. The download should name the file {original_filename_without_ext}.dst.

The digitize page must persist the uploaded image preview in State 2 (processing) and State 3 (complete) so users can compare input to output.

On mobile, the sidebar is hidden by default. A hamburger icon in the TopBar opens it. Clicking outside the drawer or pressing Escape closes it. The backdrop is the same backdrop-blur overlay as modals.