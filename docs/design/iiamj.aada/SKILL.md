---
name: design-system-liinks
description: >
  Apply the Liinks design system when building or updating UI.
  Use when creating components, choosing colors or typography,
  or reviewing designs for marketing interfaces.
---

# Liinks — Design System Skill

## When to Use

- Building new UI components for Liinks.
- Reviewing or updating existing component styles.
- Choosing colors, typography, or spacing for marketing pages.
- Checking designs against the extracted token set.

## Context

- **Product:** Liinks — https://www.liinks.co/iiamj.aada
- **Surface:** marketing
- **Audience:** Business decision-makers and potential customers
- **Character:** Conversion-focused marketing presence with a rich, diverse color palette and 5 typefaces.

## Tokens

### Colors

| Token | Value | Role |
|-------|-------|------|
| color-3 | `#FFFFFF` | Background |
| color-1 | `#1C1B19` | Text Primary |
| color-2 | `#F2EFEA` | Text Light |

### Typography

**Font stack:** Noto Sans, Patrick Hand, Syne, Space Grotesk, Times New Roman

| Level | Size | Usage |
|-------|------|-------|
| text-xs | 10px | Captions, metadata |
| text-sm | 12px | Labels, secondary text |
| text-base | 13px | Body text (default) |
| text-lg | 15px | Subheadings, emphasis |
| text-xl | 17px | Section headings |
| text-2xl | 22px | Section headings |
| text-3xl | 26px | Section headings |

**Weight scale:** 400 · 500 · 700
**Line heights:** 15px · 17.94px · 29.1456px · 13.8px · 0px · 21.528px · 20.8px · 18.2px · 13px · 16px · 12px · 10px · 14px · 16.56px

### Spacing

**Base unit:** 4px

`space-1: 3px` · `space-2: 6px` · `space-3: 7px` · `space-4: 11px` · `space-5: 12px` · `space-6: 17px` · `space-7: 22px` · `space-8: 24px` · `space-9: 28px` · `space-10: 33px` · `space-11: 98px` · `space-12: 110px` · `space-13: 139px` · `space-14: 160px` · `space-15: 367px`

### Shapes

**Border radius:** `radius-sm: 0.7px` · `radius-md: 1.4px` · `radius-lg: 2.8px` · `radius-xl: 17.5px` · `radius-full: 50%` · `radius-6: 999px`

### Elevation

- **shadow-sm:** `rgba(0, 0, 0, 0.08) 0px 1px 3px 0px, rgba(0, 0, 0, 0.06) 0px 2px 8px 0px`
- **shadow-md:** `rgba(100, 100, 111, 0.09) 0px 7px 29px 0px`
- **shadow-lg:** `rgba(0, 0, 0, 0) 0px 10px 30px 0px`

### Motion

- **duration-fast:** `all`
- **duration-fast:** `none`
- **duration-fast:** `background 0.12s`
- **duration-fast:** `background-color 0.15s`
- **duration-base:** `0.2s ease-in-out`
- **duration-base:** `opacity 0.3s`
- **duration-slow:** `0.6s ease-out both nBK1Oc_lcKRsfMjTdWar`

## Component Inventory

- **Buttons:** 3 detected
- **Links:** 5 detected
- **Inputs:** 6 detected
- **Forms:** 1 detected
- **Images:** 8 detected

## Constraints

### Always

- Use tokens from the tables above — do not introduce new values.
- Include hover, focus-visible, and disabled states for interactive elements.
- Follow the 4px spacing grid.
- Meet WCAG 2.2 AA contrast minimums.

### Never

- Do not introduce colors outside the extracted palette.
- Do not use arbitrary spacing values — stick to the scale.
- Do not mix border-radius values. Pin to the detected set (0.7px, 1.4px, 2.8px, 17.5px, 50%, 999px).
- Do not use full-uppercase text for body or paragraph content.
- Do not nest interactive elements (e.g. buttons inside links).
- Do not ship components without defining hover, focus-visible, and disabled states.

## Tone

Concise, confident, implementation-focused. Avoid filler preambles.

## Authoring Workflow

When creating or documenting a component for this system:

1. State intent — one sentence on purpose.
2. Map tokens — list every token the component uses.
3. Define anatomy — named parts with token assignments.
4. Specify states — default, hover, focus-visible, active, disabled, loading, error, empty.
5. Describe interactions — keyboard, pointer, touch, edge cases.
6. Add a11y criteria — testable pass/fail checks.
7. List anti-patterns — concrete misuse examples.
8. Close with the Definition of Done checklist.

## Output Structure

Component guidelines must contain, in order:

1. Overview (purpose, when to use, when not to use)
2. Tokens and foundations
3. Anatomy, variants, responsive behavior
4. States and interactions
5. Accessibility (ARIA, contrast, focus, screen reader)
6. Content guidelines (copy rules, tone)
7. Anti-patterns with reasoning

## Component Requirements

- Reference only tokens from the tables above.
- Define all states: default, hover, focus-visible, active, disabled, loading, error.
- Handle edge cases: empty, overflow, truncation, max content.
- Include keyboard navigation behavior.
- Document ARIA roles and labels.

## Definition of Done

- Default state renders (smoke test).
- All states visually verified.
- Zero hardcoded visual values — tokens only.
- Keyboard navigation works without pointer.
- No critical a11y violations.
- Tested at min and max breakpoint.
- At least one anti-pattern documented.
- Purpose, usage, and limitations documented.
