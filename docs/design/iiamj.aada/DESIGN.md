# Liinks

## Overview

**Product:** Liinks
**URL:** https://www.liinks.co/iiamj.aada
**Surface type:** marketing
**Audience:** Business decision-makers and potential customers
**Brand character:** Conversion-focused marketing presence with a rich, diverse color palette and 5 typefaces.

> **Note:** Surface detection confidence is low. Verify the inferred audience and brand context before relying on this file.

### Design Principles

- Consistency over novelty — reuse existing patterns before inventing new ones.
- Token-driven — every visual decision references a token, not a magic number.
- Accessible by default — compliance is a baseline, not a feature.

## Colors

| Token | Value | Role |
|-------|-------|------|
| color-3 | `#FFFFFF` | Background |
| color-1 | `#1C1B19` | Text Primary |
| color-2 | `#F2EFEA` | Text Light |

## Typography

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

## Spacing

**Base unit:** 4px

`space-1: 3px` · `space-2: 6px` · `space-3: 7px` · `space-4: 11px` · `space-5: 12px` · `space-6: 17px` · `space-7: 22px` · `space-8: 24px` · `space-9: 28px` · `space-10: 33px` · `space-11: 98px` · `space-12: 110px` · `space-13: 139px` · `space-14: 160px` · `space-15: 367px`

## Shapes

**Border radius:** `radius-sm: 0.7px` · `radius-md: 1.4px` · `radius-lg: 2.8px` · `radius-xl: 17.5px` · `radius-full: 50%` · `radius-6: 999px`

## Elevation

- **shadow-sm:** `rgba(0, 0, 0, 0.08) 0px 1px 3px 0px, rgba(0, 0, 0, 0.06) 0px 2px 8px 0px`
- **shadow-md:** `rgba(100, 100, 111, 0.09) 0px 7px 29px 0px`
- **shadow-lg:** `rgba(0, 0, 0, 0) 0px 10px 30px 0px`

## Motion

- **duration-fast:** `all`
- **duration-fast:** `none`
- **duration-fast:** `background 0.12s`
- **duration-fast:** `background-color 0.15s`
- **duration-base:** `0.2s ease-in-out`
- **duration-base:** `opacity 0.3s`
- **duration-slow:** `0.6s ease-out both nBK1Oc_lcKRsfMjTdWar`

## Components

- **Buttons:** 3 detected
- **Links:** 5 detected
- **Inputs:** 6 detected
- **Forms:** 1 detected
- **Images:** 8 detected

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
- Do not mix border-radius values. Pin to the detected set (0.7px, 1.4px, 2.8px, 17.5px, 50%, 999px).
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
- Include known page component density: - **Buttons:** 3 detected
- **Links:** 5 detected
- **Inputs:** 6 detected
- **Forms:** 1 detected
- **Images:** 8 detected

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
