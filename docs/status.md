# Status

Checklist for this repository. Local `main` and GitHub `main` are the same commit: `0dee9ef`. This is a working local app, not a production deployment.

New features are welcome when they fit this project: multi-agent paper-trading decision support. The product does not send live orders, hold funds, or give financial advice.

## Done

Shipped in `0dee9ef`:

- [x] Watchlist (add, remove, select). Home redirects to `/watchlist`.
- [x] Brief: price (CoinGecko), news (Google News RSS), and sentiment (CoinGecko community votes).
- [x] Four-agent debate on the Gemini free tier: bullish, bearish, trader, risk-management. One round, then synthesis and review.
- [x] Paper trade (simulated account, no live order).
- [x] Journal of past analyses, recommendations, and paper trades.
- [x] Backtest compared with buy-and-hold on the same asset and window.
- [x] Multi-route UI: `/watchlist`, `/brief`, `/analysis`, `/paper`, `/journal`, `/backtest`.
- [x] Graphite Night as the default theme.
- [x] shadcn/ui and Motion.

## Already true

- [x] Single local user. No login.
- [x] No on-chain connector yet. The on-chain provider is still open.
- [x] CoinGecko public API rate limits apply to price, sentiment, and backtest history.
- [x] `.env` is not in git. API keys stay on the server. `.env.example` may be committed.

## Upcoming

Not production yet:

- [ ] UX flow still not what the user wants
- [ ] Multi-user login
- [ ] Admin / super user
- [ ] Help (tour, docs, or both)
- [ ] Optional later: multi-language
- [ ] On-chain data
- [ ] Reliability, CI, deploy, and secret management
