# Status

Checklist for this repository. `main` is the shared line for this working local app. This is not a production deployment.

New features are welcome when they fit this project: multi-agent paper-trading decision support. The product does not send live orders, hold funds, or give financial advice.

## Done

- [x] Watchlist (add, remove, select) on the dashboard. `/watchlist` redirects to `/`.
- [x] Brief: price (CoinGecko), news (Google News RSS), and sentiment (CoinGecko community votes).
- [x] Four-agent debate on the Gemini free tier: bullish, bearish, trader, risk-management. One round, then synthesis and review.
- [x] Paper trade (simulated account, no live order).
- [x] Journal of past analyses, recommendations, and paper trades.
- [x] Backtest compared with buy-and-hold on the same asset and window.
- [x] UX flow redesign. Split is the app: `/` is the asset list plus preview, `/assets/[symbol]` holds the brief, debate, paper trade, journal entries for that asset, and backtest. Header links are Dashboard, Journal, Paper account, and Help, with a dark/light control at the far right. Table and Cards prototypes are removed. `/brief`, `/analysis`, `/paper`, and `/backtest` redirect to the selected asset, or to `/` when none is selected.
- [x] Graphite Night as the default theme. A header sun/moon button switches to Graphite Day. The choice is stored in this browser.
- [x] shadcn/ui and Motion.
- [x] Help page at `/help`: what the app is, each page, and the suggested flow. Linked from the header. No interactive tour.
- [x] GitHub Actions CI on push to `main` and on pull requests. Web installs with pnpm from the lockfile, then runs lint, typecheck, and build. API installs with uv from the lockfile, then runs ruff lint, format check, and package build. No API keys.

## Already true

- [x] Single local user. No login.
- [x] No on-chain connector yet. The on-chain provider is still open.
- [x] CoinGecko public API rate limits apply to price, sentiment, and backtest history.
- [x] `.env` is not in git. API keys stay on the server. `.env.example` may be committed.

## Upcoming

Not production yet.

- [ ] Live board data beyond the selected asset
  - Price, 24-hour change, sentiment, and headlines load only for the selected asset. Other rows show the symbol, the latest journal recommendation, and any paper position.
  - The 7-day line stays a labeled sample. CoinGecko daily closes are fetched only when a backtest is run, and that call stores a run for the selected asset. There is no read-only history endpoint for the board.
- [ ] Docs still describe the old journey
  - `docs/product.md` still lists Watchlist, Analysis Room, Decision, then Journal and Backtest.
  - `DESIGN.md` still describes that older screen list in the information-architecture section.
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
