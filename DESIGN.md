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

The locked product default is **Graphite Night** (quiet charcoal ground, soft sky primary). A sun/moon control in the signed-in sidebar switches to **Graphite Day**, the light counterpart of the same tokens. With no `localStorage` value, the app boots into Graphite Night. The same control sits on the logged-out frame so the theme can change before sign-in.

**Key Characteristics:**
- Routes: `/` is a product landing page when signed out and the dashboard when signed in. `/login`, `/register`, `/forgot-password`, and `/reset-password` are their own pages. `/assets/[symbol]` holds the brief, debate, paper trade, journal entries, and backtest. Settings, Help, Docs, and Admin are signed-in pages. Admin is linked only for a super user. A signed-out visit to those pages opens log in. The landing page has no sidebar and no app navigation. A compact language control on the public frame sets English, Bahasa Indonesia, or Bahasa Malaysia.
- One UI sans (Figtree) for brand and product chrome
- Semantic bullish / bearish inks only for opposing cases
- shadcn/ui components; Motion for journey continuity and page entrance

## Information architecture

The current app is a landing page, a dashboard, and one asset page. Signed-out visitors at `/` see a product landing page: a heading and introduction, the decision sequence, what the signed-in desk shows, the simulation limit, and Log in and Register. That page uses a simple frame: the product name, a short “Simulation only.” line, a compact language control, and the theme control. It does not show the sidebar, app navigation, or Help. `/login`, `/register`, `/forgot-password`, and `/reset-password` use the same frame, narrowed around the form. Sign in with email and password before the dashboard, journal, paper account, settings, help, docs, admin, or an asset page. Those routes open log in when there is no session. After sign-in, navigation is a sidebar: Dashboard, Journal, and Paper account, then Settings, then Help and Docs. Admin appears only for a super user. The sidebar can be closed on a wide screen as well as on a narrow screen. The choice is stored in this browser. A header control opens it again. The signed-in username or email, log out, and the sun/moon control sit in that header so they stay available while the sidebar is closed. On a narrow screen the same control opens the sidebar as a left drawer. Graphite Night is the default when nothing is stored. Sun switches to Graphite Day. Moon switches back to Graphite Night. Shell, landing, auth, settings, and main-page copy follow the saved language. A failed request shows the problem and how to try again. It does not reuse a waiting label or a section title as the error.

1. **Landing** (`/`, signed out) — product introduction, how a decision moves, what the desk shows, the simulation limit, then Log in and Register. No sidebar.
2. **Dashboard** (`/`, signed in) — a watchlist table. Add and remove assets. Each row shows price, 24-hour change, sentiment, the latest headline, the recommendation, and any paper position. The asset name opens `/assets/[symbol]`. Sample rows stand in only when the list is empty or cannot be loaded, and they are labeled Sample. There is no long explanatory note and no preview essay.
3. **Asset** (`/assets/[symbol]`) — brief (market, sentiment, news, on-chain) as one fact strip, then the debate as the primary section, then paper trade, a quieter journal list, and a backtest comparison. A failed price, news, sentiment, on-chain, or debate stays an error in that section. Viewing the analysis does not place an order. A paper trade is a separate action.
4. **Journal** (`/journal`) — past analyses and recommendations across assets.
5. **Paper account** (`/account`) — virtual cash, open paper positions, and simulated executions.
6. **Settings** (`/settings`) — email, username, language, password, bring-your-own-key, and authenticator. Forgot password and reset password are separate public pages.
7. **Help** (`/help`) — what the app is, each page, and the suggested flow, plus a tour of the sidebar. Signed in only.
8. **Docs** (`/docs`) — a longer description of the same product. Signed in only.
9. **Admin** (`/admin`) — connector and LLM defaults for a super user. The full API key is never shown.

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

Signed-in shell: a full-height sidebar (`w-60`, sidebar tokens) and a content column capped at `max-w-6xl`. The product name stays at the top of the sidebar, with “Simulation only.” under it, and a close control beside it. A sticky header always shows the open/close control. Username or email, log out, and the theme control sit in that header. Closing the sidebar on a wide screen stores `closed` in `localStorage` under `analysis-room-sidebar` and gives the page the full content width. Under ~768px the sidebar is a left sheet opened from the same header control. The document can show “Checking your session…” until the language cookie is read; that read sits inside a Suspense boundary so the page can prerender. Logged-out routes (`/`, `/login`, `/register`, `/forgot-password`, and `/reset-password`) use a separate frame and do not render the sidebar. The landing page uses that frame at `max-w-6xl`: one hero, a four-step sequence, a short description beside an illustrated column sample, the simulation limit, and a closing pair of actions. The sign-in card is the same shadcn Card, Input, Label, Button, and Alert, inside `max-w-md`. The dashboard, journal, and paper account put their figures in one bordered table surface. The dashboard symbol field is a short control (`w-32`) in that surface. The symbol in the table opens the asset. Settings keeps the password form inside `max-w-md`. Destructive alerts use the destructive ink, not muted body text.

## Elevation & Depth

Quiet surfaces: cards use a light ring (`ring-foreground/10`) rather than heavy shadows. Atmosphere is a soft radial wash from primary / bullish at low opacity — not neon glow.

## Motion

Library: Motion (`motion/react`).

- Sidebar active pill uses shared `layoutId` for continuity across routes. The pill does not run when reduced motion is requested.
- Hover on asset rows, nav links, text links, and buttons changes color over ~150ms. The row itself does not move; color is the feedback. Inactive rows also use a Motion `whileHover` background.
- Page frames enter with a short opacity / y / blur settle (~350ms, exponential ease-out)
- Respects `prefers-reduced-motion`: spatial motion drops, color hover remains.

## Components

Built with shadcn/ui (Base UI primitives): Button, Card, Badge, Input, Label, Alert, Empty, Skeleton, Separator, Sheet, Tabs/Toggle where needed.

### Navigation
Sidebar links mark the current page and use one icon weight. They render only after sign-in, in groups: Dashboard, Journal, and Paper account; Settings; Help and Docs. Admin is included only for a super user. The username or email, log out, and the color-mode control sit in the signed-in header: sun switches to Graphite Day, moon switches back to Graphite Night. The choice is stored in `localStorage` under `analysis-room-theme` (`dark` or `light`). A script in the document head applies the theme, and a closed sidebar, before first paint. Clearing storage returns to Graphite Night and an open sidebar. Language is stored on the account and, before sign-in, in the `analysis-room-language` cookie. If saving the language fails, the control says so. `/login`, `/register`, `/forgot-password`, and `/reset-password` are separate pages. A logged-out visit to a signed-in route, including `/help`, `/docs`, and `/admin`, opens `/login`. A signed-in visit to an auth page opens the dashboard. There is no public Help link. The sidebar closes from the header on every width, and from a control inside the wide-screen sidebar. The narrow-screen drawer also closes from its own close control and after a link is chosen. The help tour opens the sidebar before it highlights a link.

### Forms
Label above input; destructive Alert for API errors; Empty for no assets.

## Do's and Don'ts

### Do:
- **Do** keep the product name visible in the shell.
- **Do** keep a short simulation line near the product name. The recommendation, paper trade, backtest, and Help page still state the educational limit. Do not put a second disclaimer banner in the shell.
- **Do** advance the user with an explicit next-step CTA on each page.
- **Do** use theme tokens (`bg-background`, `text-primary`, `text-bullish`) instead of raw color utilities.
- **Do** boot Graphite Night when no color mode is stored.

### Don't:
- **Don't** revive the synoptic briefing / chart-navy / amber desk look.
- **Don't** use purple-indigo SaaS gradients, cream + terracotta fintech defaults, or broadsheet hairline layouts.
- **Don't** add kickers/eyebrows above headings.
- **Don't** treat monospace as a “technical” costume for ordinary copy.
