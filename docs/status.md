# Status

Checklist for this repository. `main` is the shared line for this working local app. This is not a production deployment.

New features are welcome when they fit this project: multi-agent paper-trading decision support. The product does not send live orders, hold funds, or give financial advice.

## Done

- [x] Watchlist (add, remove, select) on the dashboard. `/watchlist` redirects to `/`.
- [x] Brief for the selected asset is real provider data, not dummy figures: price and 24-hour change from CoinGecko, headlines from Google News RSS, sentiment from CoinGecko community votes, and on-chain from Coin Metrics. Every watchlist row also loads live price, 24-hour change, sentiment, and headlines from `GET /market/board`. The 7-day line stays a labeled sample. There is no history endpoint. If the list is empty or cannot be loaded, sample assets stand in and those figures are labeled Sample.
- [x] Four-agent debate on the Gemini free tier: bullish, bearish, trader, risk-management. One round, then synthesis and review.
- [x] Paper trade (simulated account, no live order).
- [x] Journal of past analyses, recommendations, and paper trades.
- [x] Backtest compared with buy-and-hold on the same asset and window.
- [x] UX flow redesign. Split is the app: `/assets/[symbol]` holds the brief, debate, paper trade, journal entries for that asset, and backtest. Table and Cards prototypes are removed. `/brief`, `/analysis`, `/paper`, and `/backtest` redirect to the selected asset, or to `/` when none is selected. The signed-in navigation is the sidebar described below.
- [x] Graphite Night as the default theme. A header sun/moon button switches to Graphite Day. The choice is stored in this browser.
- [x] shadcn/ui and Motion.
- [x] Help page at `/help`: what the app is, each page, and the suggested flow. Signed in only. A logged-out visit redirects to log in. No public Help link. Take the tour highlights the sidebar. A fuller docs page is at `/docs`, signed in only.
- [x] GitHub Actions CI on push to `main` and on pull requests. Web installs with pnpm from the lockfile, then runs the web unit tests, lint, typecheck, and build. API installs with uv from the lockfile, then runs ruff lint, format check, and package build. No API keys.
- [x] Accounts. Register, log in, and log out with email and password. The API stores a scrypt hash and a server-side session. The browser keeps an HttpOnly session cookie. Watchlist, analysis, paper trades, journal, and backtests belong to the signed-in user. A new account starts at $10,000 virtual cash. Rows that belonged to the old single local user are removed on startup because they had no password.
- [x] Settings for the signed-in user at `/settings`. The email is shown. Username, language (`en`, `id`, or `ms`), password, bring-your-own-key, and authenticator are live. Passwords are 8 to 128 characters and include a letter and a number or symbol. Forgot password and reset password are public routes. The local app reveals a one-time code when `PASSWORD_RESET_REVEAL` is not false. There is no email vendor. Login attempts are rate limited. A super user, named by `SUPERUSER_EMAIL`, configures connectors and the server LLM key at `/admin` without the full key being returned.
- [x] Logged-out landing page at `/`: a product page with the introduction, how a decision moves, what the desk shows, the simulation limit, Log in, and Register. No sidebar and no app navigation. After login the visitor is on the dashboard. Help is not linked while signed out, and `/help` redirects to log in when there is no session.
- [x] On-chain data for the selected asset, from the Coin Metrics community API (no API key): daily active addresses, transactions, and transfers. Shown on the asset page. A provider failure, including an asset outside the free catalog, is an error in that section.
- [x] Reliability. A failed price, news, sentiment, on-chain, or LLM call stays an error in that section. The asset page still renders. Transient provider and model failures (HTTP 429, 502, 503, 504, and URL errors) are retried a few times. Secret management and production deploy are not part of this local app.
- [x] `docs/product.md` and `DESIGN.md` describe the current app. Signed-out `/` is the product landing page. Signed-in `/` is the watchlist table. `/assets/[symbol]` holds the brief (including on-chain), debate, paper trade, journal entries for that asset, and backtest. The sidebar is Dashboard, Journal, Paper account, Settings, Help, and Docs, plus Admin for a super user. It closes on a wide screen and on a narrow screen. The signed-in username or email, log out, and the dark/light control sit in the header. A compact language control sits on the public frame, and Settings saves the account language. Graphite Night is the default. The sun/moon control switches to Graphite Day. Older routes redirect.
- [x] User-facing errors. A failed request shows the API’s sentence, or a sentence that names what failed and how to try again. Validation details are flattened into that sentence. Waiting labels and section titles are not used as errors. A failed language save, admin load, log out, watchlist action, or section load is shown on the page. Destructive alerts use the destructive ink.
- [x] Main content. The dashboard is a watchlist table: price, 24-hour change, sentiment, headline, recommendation, and paper position. Journal and the paper account use the same kind of table. Sample rows are labeled, without a long note.
- [x] Sidebar. Links are grouped and use one icon weight. The wide-screen sidebar closes and stays closed in this browser. The narrow-screen drawer still closes. The help tour opens the sidebar before it points at a link.
- [x] Impeccable pass for that UI, keeping Graphite Night, shadcn/ui, and Motion. `DESIGN.md` records the landing page, the closable sidebar, and the table layout.

## Already true

- [x] CoinGecko public API rate limits apply to price, sentiment, and backtest history. The Coin Metrics community catalog does not include on-chain series for every asset; those assets show a section error.
- [x] `.env` is not in git. API keys stay on the server. `.env.example` may be committed.

## Later

Not current work. Do not treat these as the next implementation slice.

- [ ] Secret management beyond local `.env`. Keys stay off git and off the client. CI does not need real API keys (see Done).
- [ ] Production deploy. Not set up. `main` is the shared line for this working local app.
