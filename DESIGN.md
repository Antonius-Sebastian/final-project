---
name: Analysis Room
description: Professional multi-step paper-trading workspace with Graphite Night as the locked default theme.
colors:
  background: "#121418"
  foreground: "#e8eaed"
  card: "#1a1d23"
  primary: "#6ea8fe"
  muted: "#9aa3b2"
  border: "#2d3340"
  bullish: "#3dd68c"
  bearish: "#f07178"
typography:
  sans:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  heading:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.02em"
rounded:
  control: "0.6rem"
  panel: "0.75rem"
spacing:
  sm: "0.5rem"
  md: "1rem"
  lg: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#0b1220"
    rounded: "{rounded.control}"
  panel:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.panel}"
---

# Design System: Analysis Room

## Overview

**Creative North Star: "Graphite Night"**

Analysis Room is a calm operate surface for retail learners: one linear journey, restrained color, and familiar product controls. Expression lives in spacing, type weight, and the journey rail — not in costume chrome.

The locked product default is **Graphite Night** (quiet charcoal ground, soft sky primary). Alternate themes remain available in the Theme picker for comparison; with no `localStorage` value, the app boots into Graphite Night.

**Key Characteristics:**
- Multi-route journey: Watchlist → Brief → Analysis → Paper trade → Journal
- One UI sans (Figtree) for brand and product chrome
- Semantic bullish / bearish inks only for opposing cases
- shadcn/ui components; Motion for journey continuity and page entrance

## Information architecture

`docs/product.md` names four screens. This UI implements that journey as five focused routes so each step has one job:

1. **Watchlist** — add, remove, select
2. **Brief** — market + sentiment + news (aggregated inputs)
3. **Analysis** — debate + decision / recommendation
4. **Paper trade** — simulated execution (separate from viewing a decision)
5. **Journal** — history (backtest later)

Multi-route is preferred over a single long page because NFR1 expects a retail user to finish the four-screen journey without assistance; separate routes make progress and next action obvious.

## Colors

Restrained neutrals plus one primary accent. Theme tokens map to shadcn CSS variables (`--background`, `--primary`, …) plus `--bullish` / `--bearish`.

### Graphite Night (default)
- **Primary sky** (#6ea8fe): primary actions, journey active state, focus
- **Charcoal ground** (#121418): page background
- **Raised card** (#1a1d23): work surfaces
- **Ink** (#e8eaed) / **Muted** (#9aa3b2)
- **Bullish** (#3dd68c) / **Bearish** (#f07178)

### Alternate themes (picker)
- **Clear Studio** — cool gray ground, teal primary
- **Porcelain Ink** — near-white, indigo primary
- **Evergreen Desk** — sage-tinted ground, forest primary
- **Contrast Ledger** — high-contrast dark, emerald primary

### Named Rules
**The Accent Budget Rule.** Primary color is for current step, primary actions, and focus — not decoration.

**The Case Color Rule.** Bullish and bearish inks mark opposing arguments only.

## Typography

**UI Font:** Figtree (self-hosted)

Operate mode uses one family. Fixed rem scale; headings share Figtree with heavier weight.

### Hierarchy
- **Page title** (~2.25–2.5rem, weight 600)
- **Card title** (~1rem, weight 500–600)
- **Body** (1rem / 1.5)
- **Meta** (0.75–0.875rem, muted)

## Layout

Centered shell `max-w-6xl`. Top brand row + Theme control + journey rail, then one page frame (title, short description, primary next action). Break gracefully under ~768px; journey rail wraps.

## Elevation & Depth

Quiet surfaces: cards use a light ring (`ring-foreground/10`) rather than heavy shadows. Atmosphere is a soft radial wash from primary / bullish at low opacity — not neon glow.

## Motion

Library: Motion (`motion/react`).

- Journey active pill uses shared `layoutId` for continuity across routes
- Page frames enter with a short opacity / y / blur settle (~350ms, exponential ease-out)
- Watchlist rows stagger lightly on first paint
- Respects `prefers-reduced-motion`

## Components

Built with shadcn/ui (Base UI primitives): Button, Card, Badge, Input, Label, Alert, Empty, Skeleton, Separator, Sheet, Tabs/Toggle where needed.

### Navigation
Numbered journey rail with clear current step. Theme picker opens in a right Sheet (comparison only; default remains Graphite Night).

### Forms
Label above input; destructive Alert for API errors; Empty for no assets.

## Do's and Don'ts

### Do:
- **Do** keep the product name visible in the shell.
- **Do** keep the educational / simulation disclaimer nearby.
- **Do** advance the user with an explicit next-step CTA on each page.
- **Do** use theme tokens (`bg-background`, `text-primary`, `text-bullish`) instead of raw color utilities.
- **Do** boot Graphite Night when no theme is stored.

### Don't:
- **Don't** revive the synoptic briefing / chart-navy / amber desk look.
- **Don't** use purple-indigo SaaS gradients, cream + terracotta fintech defaults, or broadsheet hairline layouts.
- **Don't** add kickers/eyebrows above headings.
- **Don't** treat monospace as a “technical” costume for ordinary copy.
