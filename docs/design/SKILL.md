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

- **Product:** Liinks — https://www.liinks.co/
- **Surface:** marketing
- **Audience:** Business decision-makers and potential customers
- **Character:** Conversion-focused marketing presence with a rich, diverse color palette and 4 typefaces.

## Tokens

### Colors

| Token | Value | Role |
|-------|-------|------|
| color-1 | `#1D1D28` | Text Primary |
| color-2 | `#727272` | Text Secondary |
| color-3 | `#767676` | Text Secondary |
| color-4 | `#1B97F5` | Accent |
| color-5 | `#FFFFFF` | Text Light |

### Typography

**Font stack:** Schibsted Grotesk, Noto Sans, Noto Sans Display, Times New Roman

| Level | Size | Usage |
|-------|------|-------|
| text-xs | 12px | Captions, metadata |
| text-sm | 13px | Labels, secondary text |
| text-base | 15px | Body text (default) |
| text-lg | 18px | Subheadings, emphasis |
| text-xl | 48px | Section headings |
| text-2xl | 76px | Section headings |

**Weight scale:** 400 · 500 · 600 · 700 · 800
**Line heights:** 79.8px · 57.6px · 13px · 22.4px · 28.8px · 14px · 21px · 16px · 19.5px · 14.4px

### Spacing

**Base unit:** 4px

`space-1: 1px` · `space-2: 2px` · `space-3: 4px` · `space-4: 6px` · `space-5: 8px` · `space-6: 16px` · `space-7: 24px` · `space-8: 32px` · `space-9: 64px` · `space-10: 521px` · `space-11: 541px` · `space-12: 733px`

### Shapes

**Border radius:** `radius-sm: 20px` · `radius-md: 23.8px` · `radius-lg: 28px` · `radius-full: 50%` · `radius-full: 100px` · `radius-6: 100%`

### Elevation

- **shadow-sm:** `rgba(31, 31, 40, 0.12) 0px 2px 5px 0px`
- **shadow-md:** `rgba(31, 31, 40, 0.05) 0px 2px 8px 0px, rgba(31, 31, 40, 0.12) 0px 22px 48px 0px`
- **shadow-lg:** `rgba(31, 31, 40, 0.06) 0px 4px 16px 0px`
- **shadow-xl:** `rgba(31, 31, 40, 0.06) 0px 6px 18px 0px, rgba(255, 255, 255, 0.7) 0px 0px 0px 1px inset`
- **shadow-5:** `rgba(31, 31, 40, 0.1) 0px 8px 30px 0px, rgba(255, 255, 255, 0.6) 0px 0px 0px 1px inset`
- **shadow-6:** `rgba(118, 110, 255, 0.4) -10px 16px 32px -12px, rgba(255, 108, 192, 0.32) 10px 16px 32px -12px, rgba(31, 31, 40, 0.04) 0px 4px 12px 0px`
- **shadow-7:** `rgba(31, 31, 40, 0.2) 0px 30px 64px 0px, rgba(31, 31, 40, 0.08) 0px 8px 20px 0px`

### Motion

- **duration-fast:** `all`
- **duration-fast:** `none`
- **duration-fast:** `transform 0.15s, box-shadow 0.15s`
- **duration-fast:** `transform 0.18s ease-out`
- **duration-base:** `transform 0.2s`
- **duration-base:** `transform 0.2s, box-shadow 0.2s`
- **duration-base:** `box-shadow 0.2s`
- **duration-base:** `transform 0.2s, filter 0.2s`
- **duration-base:** `transform 0.25s ease-out`
- **duration-slow:** `opacity 0.4s`
- **duration-slow:** `0.4s ease-out both ocEVXnBrpLoMM38OlHFv`
- **duration-slow:** `0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.12s both Q4t1L0jFBenwc6hvjkcK`
- **duration-slow:** `0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.21s both Q4t1L0jFBenwc6hvjkcK`
- **duration-slow:** `0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.3s both Q4t1L0jFBenwc6hvjkcK`
- **duration-slow:** `0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.39s both Q4t1L0jFBenwc6hvjkcK`
- **duration-slow:** `0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.5s both dlfoZEgbSq8ICuDufwwY`
- **duration-slow:** `0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.05s both dlfoZEgbSq8ICuDufwwY`
- **duration-slow:** `0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.62s both dlfoZEgbSq8ICuDufwwY`
- **duration-slow:** `16s ease-in-out infinite alternate dUMtyM9YHWRt_E_95BGJ`

## Component Inventory

- **Buttons:** 33 detected
- **Links:** 77 detected
- **Inputs:** 3 detected
- **Navigation:** 2 elements
- **Forms:** 3 detected
- **Images:** 147 detected

## Constraints

### Always

- Use tokens from the tables above — do not introduce new values.
- Include hover, focus-visible, and disabled states for interactive elements.
- Follow the 4px spacing grid.
- Meet WCAG 2.2 AA contrast minimums.

### Never

- Do not introduce colors outside the extracted palette.
- Do not use arbitrary spacing values — stick to the scale.
- Do not mix border-radius values. Pin to the detected set (20px, 23.8px, 28px, 50%, 100px, 100%).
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
