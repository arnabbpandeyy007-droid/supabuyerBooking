---
name: SupaBuyer Booking
colors:
  surface: '#f8f9fa'
  surface-dim: '#d9dadb'
  surface-bright: '#f8f9fa'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f4f5'
  surface-container: '#edeeef'
  surface-container-high: '#e7e8e9'
  surface-container-highest: '#e1e3e4'
  on-surface: '#191c1d'
  on-surface-variant: '#464555'
  inverse-surface: '#2e3132'
  inverse-on-surface: '#f0f1f2'
  outline: '#777587'
  outline-variant: '#c7c4d8'
  surface-tint: '#4d44e3'
  primary: '#3525cd'
  on-primary: '#ffffff'
  primary-container: '#4f46e5'
  on-primary-container: '#dad7ff'
  inverse-primary: '#c3c0ff'
  secondary: '#575e70'
  on-secondary: '#ffffff'
  secondary-container: '#d9dff5'
  on-secondary-container: '#5c6274'
  tertiary: '#7e3000'
  on-tertiary: '#ffffff'
  tertiary-container: '#a44100'
  on-tertiary-container: '#ffd2be'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e2dfff'
  primary-fixed-dim: '#c3c0ff'
  on-primary-fixed: '#0f0069'
  on-primary-fixed-variant: '#3323cc'
  secondary-fixed: '#dce2f7'
  secondary-fixed-dim: '#c0c6db'
  on-secondary-fixed: '#141b2b'
  on-secondary-fixed-variant: '#404758'
  tertiary-fixed: '#ffdbcc'
  tertiary-fixed-dim: '#ffb695'
  on-tertiary-fixed: '#351000'
  on-tertiary-fixed-variant: '#7b2f00'
  background: '#f8f9fa'
  on-background: '#191c1d'
  surface-variant: '#e1e3e4'
typography:
  headline-lg:
    fontFamily: Inter
    fontSize: 30px
    fontWeight: '700'
    lineHeight: 38px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  button:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 40px
---

## Brand & Style

The design system for this SaaS scheduling platform is built on a philosophy of **functional minimalism**. It prioritizes clarity and efficiency, ensuring that the complex task of scheduling feels effortless and transparent. The aesthetic is professional and systematic, utilizing generous white space and a restrained color palette to reduce cognitive load for users managing high-density booking data.

The style leans into **Corporate / Modern** sensibilities with a focus on high-utility interfaces. It avoids unnecessary decoration, instead using precise alignment, subtle depth, and intentional pops of color to guide the user's eye. The emotional response should be one of reliability and calm control.

## Colors

The palette is anchored by a stark white background to maintain a "SaaS-native" feel. The primary accent is a vibrant Indigo, used strategically for primary actions and active states. 

- **Primary (#4F46E5):** Used for CTA buttons, active navigation states, and critical interactive elements.
- **Secondary (#111827):** A deep charcoal for high-contrast text and primary headings.
- **Neutral Background (#F9FAFB):** Used for subtle section nesting and page backgrounds to contrast against white cards.
- **System Grays:** A range of grays from `#6B7280` (body text) to `#E5E7EB` (borders) ensures a soft but clear hierarchy.
- **Status Colors:** High-contrast tokens for Success (Emerald), Warning (Amber), and Error (Rose) are used exclusively for status badges and validation.

## Typography

This design system utilizes **Inter** across all levels to ensure maximum legibility and a systematic, neutral appearance. The typographic scale is built on a 4px baseline grid.

Headlines use tighter letter-spacing and heavier weights to create a strong visual anchor. Body text is optimized for readability with a standard 1.5x line-height ratio. Labels use a slightly increased letter-spacing and uppercase styling to distinguish metadata from interactive content.

## Layout & Spacing

The system employs a **Fluid Grid** model for dashboard views and a **Fixed Grid** (max-width: 1280px) for settings and document-heavy pages. 

- **Grid:** A 12-column system is used for desktop, collapsing to 4 columns on mobile.
- **Rhythm:** All margins and paddings must be multiples of 4px. Standard component spacing is set at 16px (md).
- **Safe Areas:** On mobile, side margins are reduced to 16px to maximize screen real estate, while desktop layouts enjoy a more breathable 40px margin.
- **Vertical Spacing:** Section containers are separated by 32px (xl) to clearly demarcate different functional areas.

## Elevation & Depth

Visual hierarchy is achieved through a combination of **Tonal Layers** and **Ambient Shadows**.

1.  **Level 0 (Base):** `#F9FAFB` – The canvas background.
2.  **Level 1 (Surface):** `#FFFFFF` – Primary cards and containers. These use a 1px border of `#E5E7EB` and a very soft shadow (0px 1px 3px rgba(0,0,0,0.1)).
3.  **Level 2 (Interactive):** Hover states on cards or buttons utilize a slightly deeper shadow (0px 4px 6px rgba(0,0,0,0.05)) to suggest "lift."
4.  **Level 3 (Overlays):** Slide-over panels and modals. These use a high-diffusion shadow and a backdrop blur (8px) on the obscured content to focus the user's attention.

## Shapes

The design system uses a **Rounded** shape language to soften the professional aesthetic and make the software feel more approachable. 

- **Standard Elements:** Buttons, input fields, and small cards use a 12px (0.75rem) corner radius.
- **Large Containers:** Main content areas and large cards use 16px (1rem).
- **Status Badges:** Use a fully rounded "pill" shape to distinguish them from interactive buttons.

## Components

### Buttons
Primary buttons use the Indigo accent with white text. Secondary buttons use a white fill with a `#E5E7EB` border. Transitions should be a subtle 150ms ease-in-out.

### Cards
Cards are the primary layout vehicle. They feature a white background, 1px light gray border, and 12px rounded corners. Padding inside cards is consistently 24px.

### Slide-over Panels
Used for "Edit" or "Detail" views to maintain context. Panels slide from the right, occupying 400px-600px width. They feature a clean header with a "Close" icon and a sticky footer for primary actions.

### Status Badges
High-contrast badges used for booking statuses (e.g., "Confirmed," "Pending," "Cancelled"). These use a semi-transparent background of the status color with high-saturation text for maximum legibility.

### Input Fields
Fields have a 1px border and 8px padding. On focus, the border transitions to Indigo with a 2px outer glow (ring) of the primary color at 20% opacity.

### Lists
Table lists use horizontal dividers only (`#F3F4F6`). Row heights are generous (min-height: 56px) to ensure touch targets are accessible and data is readable.