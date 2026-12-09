# Status

Checklist for this repository. `main` is the shared line for this working local app. This is not a production deployment.

New features are welcome when they fit this project: multi-agent paper-trading decision support. The product does not send live orders, hold funds, or give financial advice.

## Done

- [x] Watchlist (add, remove, select). Home redirects to `/watchlist`.
- [x] Brief: price (CoinGecko), news (Google News RSS), and sentiment (CoinGecko community votes).
- [x] Four-agent debate on the Gemini free tier: bullish, bearish, trader, risk-management. One round, then synthesis and review.
- [x] Paper trade (simulated account, no live order).
- [x] Journal of past analyses, recommendations, and paper trades.
- [x] Backtest compared with buy-and-hold on the same asset and window.
- [x] Multi-route UI: `/watchlist`, `/brief`, `/analysis`, `/paper`, `/journal`, `/backtest`.
- [x] Graphite Night as the default theme.
- [x] shadcn/ui and Motion.
- [x] Help page at `/help`: what the app is, each page, and the suggested flow. Linked from the journey navigation. No interactive tour.
- [x] GitHub Actions CI on push to `main` and on pull requests. Web installs with pnpm from the lockfile, then runs lint, typecheck, and build. API installs with uv from the lockfile, then runs ruff lint, format check, and package build. No API keys.

## Already true

- [x] Single local user. No login.
- [x] No on-chain connector yet. The on-chain provider is still open.
- [x] CoinGecko public API rate limits apply to price, sentiment, and backtest history.
- [x] `.env` is not in git. API keys stay on the server. `.env.example` may be committed.

## Upcoming

Not production yet.

- [ ] UX flow redesign
  - Replace the current stepper-like journey (Watchlist, Brief, Analysis, Paper trade, Journal, Backtest) with a home dashboard.
  - The dashboard shows the asset list with key data.
  - Clicking an asset opens a detail page, in the role today’s Brief plays.
  - Prototypes of flow options are being prepared separately for the owner to choose from.
- [ ] Help
  - Docs page is done (`/help`).
  - Interactive tour is still open.
- [ ] Documentation page
  - Fuller product docs than the short `/help` page.
  - Not started.
- [ ] Auth
  - Multi-user register, login, and logout.
  - Change password.
  - Forgot password and reset password.
  - Today is still one local user. How accounts work is not chosen yet.
- [ ] User settings / profile page
  - A page for the signed-in user’s own settings.
  - Not started. Depends on auth.
- [ ] Admin / super user
  - A role above a normal account.
  - What that role can do is not decided.
- [ ] Multi-language
  - Optional, later.
  - Which languages to support is not decided.
- [ ] On-chain data
  - No connector yet.
  - The on-chain provider is still open.
- [ ] Deploy and secret management
  - CI is in place (see Done). It does not need real API keys.
  - Production deploy is not set up.
  - Secret management beyond local `.env` is still open. Keys stay off git and off the client.
  - Reliability work is still open: a failed data source or LLM should stay a clear error.
