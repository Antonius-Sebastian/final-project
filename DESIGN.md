---
name: Analysis Room
description: Dashboard and asset page for paper-trading decision support. Graphite Night is the default; a header sun/moon control switches to Graphite Day.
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

Analysis Room is a calm operate surface for retail learners: a dashboard, one asset page, restrained color, and familiar product controls. Expression lives in spacing and type weight, not in costume chrome.

The locked product default is **Graphite Night** (quiet charcoal ground, soft sky primary). A sun/moon control in the header switches to **Graphite Day**, the light counterpart of the same tokens. With no `localStorage` value, the app boots into Graphite Night.

**Key Characteristics:**
- Routes: `/` dashboard (asset list plus preview), `/assets/[symbol]` for the brief, debate, paper trade, journal entries, and backtest, plus Journal, Paper account, and Help. Register and log in before those pages. Help stays open without a session.
- One UI sans (Figtree) for brand and product chrome
- Semantic bullish / bearish inks only for opposing cases
- shadcn/ui components; Motion for journey continuity and page entrance

## Information architecture

The current app is a dashboard plus one asset page. Sign in with email and password before the dashboard, journal, paper account, or an asset page. Help stays open without a session. The signed-in email and log out sit in the header, then the sun/moon control at the far right of that row. Graphite Night is the default when nothing is stored. Sun switches to Graphite Day. Moon switches back to Graphite Night.

1. **Dashboard** (`/`) — asset list (add, remove, select) with a preview of the selected asset. The preview shows live price, 24-hour change, sentiment, and headlines for that asset. The 7-day line is a labeled sample. Other rows show the symbol, the latest journal recommendation, and any paper position.
2. **Asset** (`/assets/[symbol]`) — brief (market, sentiment, news), debate and recommendation, paper trade, journal entries for that asset, and backtest. Viewing the analysis does not place an order. A paper trade is a separate action.
3. **Journal** (`/journal`) — past analyses and recommendations across assets.
4. **Paper account** (`/account`) — virtual cash, open paper positions, and simulated executions.
5. **Help** (`/help`) — what the app is, each page, and the suggested flow.

Older addresses redirect. `/watchlist` opens `/`. `/brief`, `/analysis`, `/paper`, and `/backtest` open the selected asset, or `/` when none is selected. `/prototype` opens `/`. `/prototype/journal` opens `/journal`. `/prototype/account` opens `/account`. `/prototype/[symbol]` opens `/assets/[symbol]`.

## Colors

Restrained neutrals plus one primary accent. Theme tokens map to shadcn CSS variables (`--background`, `--primary`, …) plus `--bullish` / `--bearish`.

### Graphite Night (default)
- **Primary sky** (#6ea8fe): primary actions, journey active state, focus
- **Charcoal ground** (#121418): page background
- **Raised card** (#1a1d23): work surfaces
- **Ink** (#e8eaed) / **Muted** (#9aa3b2)
- **Bullish** (#3dd68c) / **Bearish** (#f07178)

### Graphite Day (light)
Same sky primary and the same cool gray family, with the night ground and ink swapped so text stays readable.
- **Primary sky** (#6ea8fe), label (#0b1220)
- **Ground** (#e8eaed): the night ink, used as the page background
- **Raised card** (#f7f8fa)
- **Ink** (#121418) / **Muted** (#5c6774)
- **Border** (#c5ccd4)
- **Bullish** (#178a52) / **Bearish** (#c23d48): the night signals, darkened so they read on the light ground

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

Centered shell `max-w-6xl`. Top brand row, then Dashboard, Journal, Paper account, and Help. The signed-in email and log out sit just before the color-mode control, which stays at the far right. Break gracefully under ~768px; the header links wrap, the email hides on the narrowest width, and the mode control stays at the right. The sign-in card is the same shadcn Card, Input, Label, Button, and Alert, centered at `max-w-md`.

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
Header links mark the current page. When a session is present, the email and a log-out button sit after the links. The color-mode control is an icon button at the far right: sun switches to Graphite Day, moon switches back to Graphite Night. The choice is stored in `localStorage` under `analysis-room-theme` (`dark` or `light`). A script in the document head applies it before first paint. Clearing storage returns to Graphite Night.

### Forms
Label above input; destructive Alert for API errors; Empty for no assets.

## Do's and Don'ts

### Do:
- **Do** keep the product name visible in the shell.
- **Do** keep the educational / simulation disclaimer nearby.
- **Do** advance the user with an explicit next-step CTA on each page.
- **Do** use theme tokens (`bg-background`, `text-primary`, `text-bullish`) instead of raw color utilities.
- **Do** boot Graphite Night when no color mode is stored.

### Don't:
- **Don't** revive the synoptic briefing / chart-navy / amber desk look.
- **Don't** use purple-indigo SaaS gradients, cream + terracotta fintech defaults, or broadsheet hairline layouts.
- **Don't** add kickers/eyebrows above headings.
- **Don't** treat monospace as a “technical” costume for ordinary copy.
