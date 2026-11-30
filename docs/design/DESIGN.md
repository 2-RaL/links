# Liinks

## Overview

**Product:** Liinks
**URL:** https://www.liinks.co/
**Surface type:** marketing
**Audience:** Business decision-makers and potential customers
**Brand character:** Conversion-focused marketing presence with a rich, diverse color palette and 4 typefaces.

### Design Principles

- Consistency over novelty — reuse existing patterns before inventing new ones.
- Token-driven — every visual decision references a token, not a magic number.
- Accessible by default — compliance is a baseline, not a feature.

## Colors

| Token | Value | Role |
|-------|-------|------|
| color-1 | `#1D1D28` | Text Primary |
| color-2 | `#727272` | Text Secondary |
| color-3 | `#767676` | Text Secondary |
| color-4 | `#1B97F5` | Accent |
| color-5 | `#FFFFFF` | Text Light |

## Typography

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

## Spacing

**Base unit:** 4px

`space-1: 1px` · `space-2: 2px` · `space-3: 4px` · `space-4: 6px` · `space-5: 8px` · `space-6: 16px` · `space-7: 24px` · `space-8: 32px` · `space-9: 64px` · `space-10: 521px` · `space-11: 541px` · `space-12: 733px`

## Shapes

**Border radius:** `radius-sm: 20px` · `radius-md: 23.8px` · `radius-lg: 28px` · `radius-full: 50%` · `radius-full: 100px` · `radius-6: 100%`

## Elevation

- **shadow-sm:** `rgba(31, 31, 40, 0.12) 0px 2px 5px 0px`
- **shadow-md:** `rgba(31, 31, 40, 0.05) 0px 2px 8px 0px, rgba(31, 31, 40, 0.12) 0px 22px 48px 0px`
- **shadow-lg:** `rgba(31, 31, 40, 0.06) 0px 4px 16px 0px`
- **shadow-xl:** `rgba(31, 31, 40, 0.06) 0px 6px 18px 0px, rgba(255, 255, 255, 0.7) 0px 0px 0px 1px inset`
- **shadow-5:** `rgba(31, 31, 40, 0.1) 0px 8px 30px 0px, rgba(255, 255, 255, 0.6) 0px 0px 0px 1px inset`
- **shadow-6:** `rgba(118, 110, 255, 0.4) -10px 16px 32px -12px, rgba(255, 108, 192, 0.32) 10px 16px 32px -12px, rgba(31, 31, 40, 0.04) 0px 4px 12px 0px`
- **shadow-7:** `rgba(31, 31, 40, 0.2) 0px 30px 64px 0px, rgba(31, 31, 40, 0.08) 0px 8px 20px 0px`

## Motion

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

## Components

- **Buttons:** 33 detected
- **Links:** 77 detected
- **Inputs:** 3 detected
- **Navigation:** 2 elements
- **Forms:** 3 detected
- **Images:** 147 detected

## Do's and Don'ts

### Do

- Reference tokens by name, not raw values — agents and developers should use `color.text.primary`, not `#171717`.
- Define all interactive states: default, hover, focus-visible, active, disabled.
- Use the spacing scale for all padding, margin, and gap values.
- Write content in sentence case. Reserve ALL CAPS for acronyms only.
- Test every component at the smallest and largest breakpoint before shipping.

### Don't

- Do not introduce colors outside the extracted palette.
- Do not use arbitrary spacing values — stick to the scale.
- Do not mix border-radius values. Pin to the detected set (20px, 23.8px, 28px, 50%, 100px, 100%).
- Do not use full-uppercase text for body or paragraph content.
- Do not nest interactive elements (e.g. buttons inside links).
- Do not ship components without defining hover, focus-visible, and disabled states.

## Writing Tone

Concise, confident, implementation-focused. Avoid filler preambles.

## Authoring Workflow

When creating or updating a component guideline for this system, follow this sequence:

1. **State the intent** — one sentence on what the component does and why it exists.
2. **Map tokens** — list every color, spacing, typography, and radius token the component uses. No raw values.
3. **Define anatomy** — break the component into named parts (container, label, icon, etc.) with their token assignments.
4. **Specify states** — document every state: default, hover, focus-visible, active, disabled, loading, error, empty.
5. **Describe interactions** — keyboard, pointer, and touch behavior, including edge cases (long content, overflow, truncation).
6. **Add accessibility criteria** — write testable pass/fail checks (e.g. "focus ring must be visible at 3:1 contrast").
7. **List anti-patterns** — concrete examples of misuse with a brief explanation of why each is wrong.
8. **Close with a QA checklist** — a mechanical list of verifiable items (see Definition of Done below).

## Required Output Structure

Every component guideline produced from this system must contain these sections, in order:

1. Overview — purpose, when to use, when not to use.
2. Tokens and foundations — all referenced tokens from the tables above.
3. Anatomy and variants — named parts, variant matrix, responsive behavior.
4. States and interactions — full state table, keyboard/pointer/touch behavior.
5. Accessibility — ARIA attributes, contrast requirements, focus management, screen reader behavior.
6. Content guidelines — copy length, tone, capitalisation, placeholder text rules.
7. Anti-patterns — explicit examples of what not to build, with reasoning.

## Component Requirements

Every component built against this system must:

- Reference only tokens defined in the tables above — no hardcoded hex, px, or font values.
- Define all interactive states: default, hover, focus-visible, active, disabled, loading, error.
- Specify responsive behavior at the smallest and largest supported breakpoint.
- Handle edge cases: empty state, overflow / truncation, maximum content length.
- Include keyboard navigation (Tab, Enter, Escape, Arrow keys where applicable).
- Document ARIA roles, labels, and live-region behavior where relevant.
- Include known page component density: - **Buttons:** 33 detected
- **Links:** 77 detected
- **Inputs:** 3 detected
- **Navigation:** 2 elements
- **Forms:** 3 detected
- **Images:** 147 detected

## Definition of Done

A component is not complete until every item below is checked:

- Renders correctly in its default state (smoke test).
- All states documented and visually verified (hover, focus, disabled, loading, error, empty).
- All visual values use design tokens — zero hardcoded values.
- Keyboard navigation works without a pointer.
- No critical accessibility violations (contrast, ARIA, focus order).
- Tested at smallest and largest breakpoint.
- Anti-patterns section lists at least one concrete misuse example.
- Documentation covers purpose, usage, props/API, and limitations.
