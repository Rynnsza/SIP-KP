---
name: Academic Engineering System
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#44474d'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#75777e'
  outline-variant: '#c5c6cd'
  surface-tint: '#515f78'
  primary: '#000000'
  on-primary: '#ffffff'
  primary-container: '#0d1c32'
  on-primary-container: '#76849f'
  inverse-primary: '#b9c7e4'
  secondary: '#1d4ed8'
  on-secondary: '#ffffff'
  secondary-container: '#4069f2'
  on-secondary-container: '#fffbff'
  tertiary: '#000000'
  on-tertiary: '#ffffff'
  tertiary-container: '#001d31'
  on-tertiary-container: '#188ace'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d6e3ff'
  primary-fixed-dim: '#b9c7e4'
  on-primary-fixed: '#0d1c32'
  on-primary-fixed-variant: '#39475f'
  secondary-fixed: '#dce1ff'
  secondary-fixed-dim: '#b7c4ff'
  on-secondary-fixed: '#001551'
  on-secondary-fixed-variant: '#0039b5'
  tertiary-fixed: '#cce5ff'
  tertiary-fixed-dim: '#93ccff'
  on-tertiary-fixed: '#001d31'
  on-tertiary-fixed-variant: '#004b73'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  headline-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 30px
    fontWeight: '700'
    lineHeight: 38px
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.015em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.005em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: 0em
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0em
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
    letterSpacing: 0.01em
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.005em
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.03em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 1rem
  margin: 2rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

The design system projects authority, academic rigor, and technological precision. Designed for engineering faculty, researchers, and students, the visual language balances enterprise-grade efficiency with institutional prestige.

### Emotional Response & Identity
- **Institutional Rigor:** Deep navy tones convey intellectual heritage, stability, and professional trust.
- **Engineering Clarity:** Clean structural grids, high contrast, and dense information architectures respect technical workflows without inducing cognitive fatigue.
- **Architectural Poise:** Crisp surface separation, calculated edge geometries, and subtle ambient depth deliver a modern workspace aesthetic.

### Aesthetic Approach
A tailored execution of **Corporate / Modern Enterprise** with architectural styling. The interface rejects unnecessary decorative flourishes in favor of structured data layouts, crisp slate delimiters, refined optical hierarchy, and deliberate micro-interactions suited for mission-critical academic engineering management.

## Colors

The color palette is built around deep maritime navies, focused cobalt accents, and balanced slate neutrals to support data density and WCAG AAA compliance across primary workflows.

### Palette Architecture
- **Primary (`#0A192F`):** Deep Navy. Anchors top-level navigation, key header regions, authoritative markers, and major structural frameworks.
- **Secondary (`#1D4ED8`):** Royal Cobalt. Dedicated to interactive controls, primary calls to action, focus rings, and high-priority active states.
- **Tertiary (`#0284C7`):** Engineering Cyan. Reserved for progress indicators, technical telemetry, computational status badges, and secondary analytical highlights.
- **Neutral (`#64748B`):** Slate. Drives supporting typography, structural dividers, subtle borders, and inactive interface elements.

### Surface Hierarchy & Contrast
- **Base Canvas:** Pure White (`#FFFFFF`) for primary analytical surfaces and document bodies, contrasted against Off-Canvas Slate (`#F8FAFC`) for page backgrounds.
- **Elevated Surfaces:** Surface White (`#FFFFFF`) with distinct 1px slate borders (`#E2E8F0`) to ensure crisp edge definition without heavy drop shadows.
- **Text Tiers:** Direct text uses Midnight Slate (`#0F172A`) for maximum contrast against white fields, muted body in `#334155`, and metadata in `#64748B`.

## Typography

The typographic pairing balances geometric authority with high-density utility:

- **Display & Section Headers (Plus Jakarta Sans):** Introduces a modern, refined structural posture for institutional credentials, module headings, and metric counters.
- **Body, Inputs & Data Grids (Inter):** Maximizes readability across analytical dashboards, complex grade books, schedule matrices, and technical lab documentation.
- **Tabular Numerics:** Numerical values across research matrices and academic evaluation tables should consistently leverage tabular figures (`font-variant-numeric: tabular-nums`) to preserve column vertical alignment.

## Layout & Spacing

The layout employs a systematic 12-column fluid grid engineered for responsive dashboards and high-density portals.

### Breakpoints & Adaptations
- **Desktop (≥ 1280px):** 12-column grid, `margin: 2rem`, `gutter: 1.5rem`. Enables side navigation, multi-column analytics, and split-pane lab inspection modules.
- **Tablet (768px – 1279px):** 8-column grid, `margin: 1.5rem`, `gutter: 1rem`. Side navigation condenses into an icon-rail or collapsible off-canvas drawer.
- **Mobile (< 768px):** 4-column grid, `margin: 1rem`, `gutter: 1rem`. Data grids transition into grouped record cards; persistent top bar handles global actions.

### Spacing Principles
- Density levels prioritize visibility over empty space, using `space-sm` (8px) and `space-md` (16px) for intra-component structure.
- Major module separation uses `space-lg` (24px) to preserve cognitive clarity without excessive vertical scrolling.

## Elevation & Depth

Visual hierarchy relies on crisp architectural surfaces and low-contrast borders rather than diffuse, floating shadows.

### Elevation Strategy
- **Base Level (Canvas):** Flat `#F8FAFC` background.
- **Level 1 (Card & Module Surfaces):** Pure `#FFFFFF` surfaces bounded by a sharp `1px solid #E2E8F0` border. Shadow is minimalist and navy-tinted: `0 1px 3px 0 rgba(10, 25, 47, 0.05)`.
- **Level 2 (Popovers, Dropdowns, Flyouts):** Lifted with `0 4px 12px -2px rgba(10, 25, 47, 0.08), 0 2px 6px -1px rgba(10, 25, 47, 0.04)` with a `1px solid #CBD5E1` boundary.
- **Level 3 (Modals & Critical Dialogs):** Centered overlay layered with `0 20px 25px -5px rgba(10, 25, 47, 0.14), 0 8px 10px -6px rgba(10, 25, 47, 0.06)`, framed over a dark backdrop blur (`rgba(10, 25, 47, 0.45)` with `4px` blur).

## Shapes

The design system incorporates refined, disciplined roundedness (`level 2`) to balance contemporary aesthetics with enterprise stability:

- Standard controls, text fields, badges, and list entries use `0.5rem` (`8px`) radii.
- Surface cards, analytical containers, and panels scale to `rounded-lg` (`1rem` / `16px`).
- Specialized floating panels or hero modal structures utilize `rounded-xl` (`1.5rem` / `24px`).
- Circular geometry is strictly reserved for user avatars, status pips, and progress rings.

## Components

### Buttons
- **Primary:** Filled `#1D4ED8` with white text. Hover state deepens to `#1E3A8A`. Focused with a 2px offset ring in `#1D4ED8`. Border radius `0.5rem`.
- **Secondary:** Surface `#FFFFFF` with a `1px solid #CBD5E1` border and `#0A192F` text. Hover transitions to `#F1F5F9`.
- **Destructive:** Soft crimson tint (`#FEF2F2`) with `#DC2626` text and border for non-intrusive operations; solid `#DC2626` with white text for irreversible actions.

### Input Fields & Controls
- **Text Inputs:** Pure white surface, `1px solid #CBD5E1`, padded with `space-sm` vertical and `space-md` horizontal. Focused border shifts to `#1D4ED8` with an explicit outer glow `0 0 0 3px rgba(29, 78, 216, 0.15)`.
- **Checkboxes & Radios:** Solid `#1D4ED8` checked state with crisp white glyphs. Unchecked border in `#94A3B8`. Radii: 4px for checkboxes, 50% for radios.

### Cards & Analytical Panels
- White structural containers with `rounded-lg` geometry and `1px solid #E2E8F0`.
- Card headers feature clear separation via an optional subtle border divider and distinct `headline-sm` labeling.

### Chips & Badges
- **Status Badges:** Compact `label-sm` font, padding `2px 8px`, rounded to `0.375rem`.
  - Active/Success: `#ECFDF5` background, `#047857` text.
  - Engineering Alert/Pending: `#FFFBEB` background, `#B45309` text.
  - Technical Info: `#F0F9FF` background, `#0369A1` text.

### Data Tables & Course Matrices
- Alternating subtle rows (`#FFFFFF` to `#F8FAFC`), 1px bottom border in `#F1F5F9`.
- Sticky column headers rendered in `#0A192F` with muted slate uppercase labels (`label-sm`).