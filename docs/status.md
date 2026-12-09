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
- [x] UX flow redesign. Split is the app: `/assets/[symbol]` holds the brief, debate, paper trade, journal entries for that asset, and backtest. Table and Cards prototypes are removed. `/brief`, `/analysis`, `/paper`, and `/backtest` redirect to the selected asset, or to `/` when none is selected. The signed-in navigation is the sidebar described below.
- [x] Graphite Night as the default theme. A header sun/moon button switches to Graphite Day. The choice is stored in this browser.
- [x] shadcn/ui and Motion.
- [x] Help page at `/help`: what the app is, each page, and the suggested flow. Signed in only. A logged-out visit redirects to log in. No public Help link. No interactive tour.
- [x] GitHub Actions CI on push to `main` and on pull requests. Web installs with pnpm from the lockfile, then runs the logged-out help redirect test, lint, typecheck, and build. API installs with uv from the lockfile, then runs ruff lint, format check, and package build. No API keys.
- [x] Accounts. Register, log in, and log out with email and password. The API stores a scrypt hash and a server-side session. The browser keeps an HttpOnly session cookie. Watchlist, analysis, paper trades, journal, and backtests belong to the signed-in user. A new account starts at $10,000 virtual cash. Rows that belonged to the old single local user are removed on startup because they had no password.
- [x] Settings for the signed-in user at `/settings`. The email is shown. The password changes when the current password matches and the new one is 8 to 128 characters. Bring-your-own-key, language, and preferences are on the page as disabled placeholders marked not live. No forgot-password or reset-password flow.
- [x] Logged-out landing page at `/`: a short product introduction, Log in, and Register. No sidebar and no app navigation. After login the visitor is on the dashboard. Help is not linked while signed out, and `/help` redirects to log in when there is no session.
- [x] On-chain data for the selected asset, from the Coin Metrics community API (no API key): daily active addresses, transactions, and transfers. Shown on the asset page. A provider failure, including an asset outside the free catalog, is an error in that section.
- [x] Reliability part 1. A failed price, news, sentiment, on-chain, or LLM call stays a clear error in that section. The asset page still renders. No retry infrastructure, secret manager, or deploy.
- [x] `docs/product.md` and `DESIGN.md` describe the current app. Signed-out `/` is the landing page. Signed-in `/` is the asset list plus preview. `/assets/[symbol]` holds the brief (including on-chain), debate, paper trade, journal entries for that asset, and backtest. The sidebar is Dashboard, Journal, Paper account, Settings, and Help, with the signed-in email and log out, then the dark/light control. Graphite Night is the default. The sun/moon control switches to Graphite Day. Older routes redirect.

## Already true

- [x] CoinGecko public API rate limits apply to price, sentiment, and backtest history. The Coin Metrics community catalog does not include on-chain series for every asset; those assets show a section error.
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

- [ ] Forgot password and reset password.
- [ ] Super user for connector, LLM, and BYOK configuration.
- [ ] Stronger auth and security: rate limits, 2FA, and a fuller password policy.
- [ ] Clearer per-user profile fields: username, live BYOK, and password rules beyond the current 8-to-128-character check.
- [ ] Reliability part 2. Part 1 (a failed section stays an error and the page still renders) is done. Retries, secret management, and deploy stay out.
