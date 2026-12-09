# Status

Checklist for this repository. `main` is the shared line for this working local app. This is not a production deployment.

New features are welcome when they fit this project: multi-agent paper-trading decision support. The product does not send live orders, hold funds, or give financial advice.

## Done

- [x] Watchlist (add, remove, select) on the dashboard. `/watchlist` redirects to `/`.
- [x] Brief for the selected asset is real provider data, not dummy figures: price and 24-hour change from CoinGecko, headlines from Google News RSS, sentiment from CoinGecko community votes. The 7-day line on the board is a labeled sample. Other board rows do not load live price, sentiment, or headlines. They show the symbol, the latest journal recommendation, and any paper position. If the list is empty or cannot be loaded, sample assets stand in and those figures are labeled Sample.
- [x] Four-agent debate on the Gemini free tier: bullish, bearish, trader, risk-management. One round, then synthesis and review.
- [x] Paper trade (simulated account, no live order).
- [x] Journal of past analyses, recommendations, and paper trades.
- [x] Backtest compared with buy-and-hold on the same asset and window.
- [x] UX flow redesign. Split is the app: `/` is the asset list plus preview, `/assets/[symbol]` holds the brief, debate, paper trade, journal entries for that asset, and backtest. Header links are Dashboard, Journal, Paper account, and Help, with a dark/light control at the far right. Table and Cards prototypes are removed. `/brief`, `/analysis`, `/paper`, and `/backtest` redirect to the selected asset, or to `/` when none is selected.
- [x] Graphite Night as the default theme. A header sun/moon button switches to Graphite Day. The choice is stored in this browser.
- [x] shadcn/ui and Motion.
- [x] Help page at `/help`: what the app is, each page, and the suggested flow. Linked from the header. No interactive tour.
- [x] GitHub Actions CI on push to `main` and on pull requests. Web installs with pnpm from the lockfile, then runs lint, typecheck, and build. API installs with uv from the lockfile, then runs ruff lint, format check, and package build. No API keys.
- [x] Accounts. Register, log in, and log out with email and password. The API stores a scrypt hash and a server-side session. The browser keeps an HttpOnly session cookie. Watchlist, analysis, paper trades, journal, and backtests belong to the signed-in user. A new account starts at $10,000 virtual cash. Help stays available before sign-in. No profile page, password reset, or admin role. Rows that belonged to the old single local user are removed on startup because they had no password.
- [x] `docs/product.md` and `DESIGN.md` describe the current app. `/` is the asset list plus preview. `/assets/[symbol]` holds the brief, debate, paper trade, journal entries for that asset, and backtest. Header links are Dashboard, Journal, Paper account, and Help, with the signed-in email and log out, then the dark/light control at the far right. Graphite Night is the default. The sun/moon control switches to Graphite Day. Older routes redirect.

## Already true

- [x] No on-chain connector yet. The on-chain provider is still open.
- [x] CoinGecko public API rate limits apply to price, sentiment, and backtest history.
- [x] `.env` is not in git. API keys stay on the server. `.env.example` may be committed.

## Later

Not current work. Do not treat these as the next implementation slice.

### Prototype, leave for now

- [ ] Live board data beyond the selected asset
  - The selected asset’s price, 24-hour change, and sentiment already come from CoinGecko. Its headlines already come from Google News. Those figures are provider responses, not dummy data.
  - The 7-day line stays a labeled sample. CoinGecko daily closes are fetched only when a backtest is run, and that call stores a run for the selected asset. There is no read-only history endpoint for the board.
  - Other board rows do not load live price, sentiment, or headlines. They show the symbol, the latest journal recommendation, and any paper position.

### Optional, not now

- [ ] Interactive help tour. The `/help` page itself is already done (see Done).
- [ ] Fuller documentation page beyond the short `/help` page. Not started.
- [ ] Multi-language. Which languages to support is not decided.
- [ ] Secret management beyond local `.env`. Keys stay off git and off the client. CI does not need real API keys (see Done).
- [ ] Production deploy. Not set up. `main` is the shared line for this working local app.

### Open, eligible later

Do not implement these now.

- [ ] Auth extras
  - Change password.
  - Forgot password and reset password.
  - Register, login, and logout are done (see Done).
- [ ] User settings / profile page
  - A page for the signed-in user’s own settings.
  - Not started. Depends on auth.
- [ ] Admin / super user
  - A role above a normal account.
  - What that role can do is not decided.
- [ ] On-chain data
  - No connector yet.
  - The on-chain provider is still open.
- [ ] Reliability
  - A failed data source or LLM should stay a clear error.
  - Still open.
