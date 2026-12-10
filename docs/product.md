# Product

Multi-agent platform for cryptocurrency investment analysis. A retail user picks an asset, reads a structured debate, and gets a proposed decision with its reasoning. The platform is a decision-support and educational tool. It does not trade, hold funds, or give financial advice.

Requirements below are extracted from the CPP400 proposal (`CPP400_Project_Proposal.docx` and `proposal-assets/build_docx.py` in the proposal repo). They are the implementation contract. Acceptance rows are targets, not evidence that the system already meets them.

Undecided items are listed in `docs/open-decisions.md`. Do not invent answers for them while building.

## Users

Primary: retail cryptocurrency investors and enthusiasts who want a balanced reading of an asset, not a raw data dump. Each person registers and signs in. Their watchlist, analyses, paper trades, and journal belong to that account. Secondary: learners watching a bullish case and a bearish case being weighed. Institutional desks and high-frequency trading are out of audience.

## Scope

In scope:

- Public multi-source data through pluggable connectors: price and technical indicators, on-chain data, news, and market sentiment.
- An orchestration and debate engine for four agents, each replaceable without rewriting the core workflow.
- A transparent recommendation for one selected cryptocurrency.
- Paper-trading and backtesting against a buy-and-hold baseline.

Out of scope:

- Real trades, and any connection to a live brokerage, exchange order API, or bank account.
- Custody or management of real user funds.
- Licensed financial advice, or any guarantee of profit.

The user keeps the final investment decision.

## Screens

The current app is a landing page, a dashboard, and one asset page. Signed-out visitors at `/` see a product landing page and can log in or register. That page has no sidebar and no app navigation. The same language menu sets English, Bahasa Indonesia, or Bahasa Malaysia before and after sign-in. Help is public. Sign in with email and password before the dashboard, journal, paper account, settings, admin, or an asset page. Those routes redirect to log in when there is no session. `/docs` redirects to `/help`. After sign-in, navigation is a sidebar: Dashboard, Journal, Paper account, Settings, and Help. Admin appears only for a super user. The sidebar can be closed on a wide screen and on a narrow screen. The signed-in email, the language menu, log out, and the sun/moon control sit in the header. Settings saves language and password, bring-your-own-key when it is allowed, and the authenticator. Password changes only while signed in. A failed action shows what went wrong and how to try again. Graphite Night is the default. The sun switches to Graphite Day. The moon switches back. Shell and main-page copy follow the saved language. An empty watchlist, journal, and paper account stay empty. A new account starts with an empty watchlist and $10,000 virtual cash.

1. **Landing** (`/`, signed out) — who it is for, both cases and a virtual-cash paper trade, one limit sentence, what happens after register, one Log in / Register pair, a link to the FAQ, and one labeled example of a bull case, a bear case, and a recommendation. No sidebar.
2. **Dashboard** (`/`, signed in) — add and remove assets in a table. Every watchlist row loads live price and 24-hour change (CoinGecko), sentiment (CoinGecko community votes), and the latest headline (Google News), plus the latest journal recommendation and any paper position. An empty list stays empty. A failed load shows the error, a retry, and the same empty table. Opening an asset goes to `/assets/[symbol]`.
3. **Asset** (`/assets/[symbol]`) — brief (price, sentiment, news, technical indicators, and on-chain), debate, paper trade, journal entries for that asset, and backtest. On-chain activity is daily active addresses, transactions, and transfers from the Coin Metrics community API. If price, news, sentiment, on-chain, or the debate fails, that section shows the error and the rest of the page stays up. Transient provider and model failures are retried a few times first. The debate runs in order: bullish case, bearish case, rebuttals, trader synthesis, risk-management review. The recommendation shows the trader proposal and the risk-management review as two layers. The final action is the review, with its reasoning, the key bullish and bearish points, and the risk constraints (position size, stop, take-profit, risk-to-reward). Stop and take-profit are recorded and are not executed. The data used at debate time is shown separately from the live brief. The user can read the transcript and run a paper trade. A disclaimer states the educational and simulation limit. Backtest compares the recorded decisions with buy-and-hold for the same asset and window and does not change the paper account. Named metrics: return, win rate, maximum drawdown, approximate Sharpe ratio, trade count. Chrome on this page follows the chosen language.
4. **Journal** (`/journal`) — past analyses and recommendations across assets. An empty journal stays empty.
5. **Paper account** (`/account`) — that account’s virtual cash, open paper positions, and simulated executions. A new account shows $10,000 virtual cash and no positions.
6. **Settings** (`/settings`) — email, language, password, bring-your-own-key when the super user allows it, and authenticator for the signed-in user. Authenticator setup shows a QR code, a copyable secret, and a confirm step.
7. **Help** (`/help`) — a public FAQ, including a dummy contact at feedback@example.com that does not send or receive mail. `/docs` redirects here.
8. **Admin** (`/admin`) — connector and LLM defaults for a super user. The full key is not returned.

Older addresses redirect. `/watchlist` opens `/`. `/brief`, `/analysis`, `/paper`, and `/backtest` open the selected asset, or `/` when none is selected. `/prototype` opens `/`. `/prototype/journal` opens `/journal`. `/prototype/account` opens `/account`. `/prototype/[symbol]` opens `/assets/[symbol]`.

Showing an analysis never places an order. A paper trade is a separate action.

## Agents

| Role | Job |
|---|---|
| Bullish | Case for the selected asset |
| Bearish | Case against the selected asset |
| Trader | Proposed decision and rationale from the closed debate |
| Risk-Management | Review before release; may constrain position size and stop-loss |

Debate order is fixed. Round count is still open.

## Functional requirements

| ID | Requirement | Description |
|---|---|---|
| FR1 | Watchlist management | The user can add, remove, and select cryptocurrencies to track and analyse. |
| FR2 | Multi-source data aggregation | The system collects price and technical, on-chain, news, and market-sentiment data through pluggable connectors. |
| FR3 | Bullish–bearish debate | A bullish agent and a bearish agent argue the selected asset over one or more rounds. |
| FR4 | Trader synthesis | The trader agent forms a proposed decision with a supporting rationale. |
| FR5 | Risk-management review | The risk-management agent adjusts or constrains the proposed decision before it is finalised. |
| FR6 | Transparent recommendation | The final recommendation is shown with the reasoning and the key bullish and bearish points. |
| FR7 | Reasoning transcript | The user can read the full debate transcript for each analysis. |
| FR8 | Paper-trading simulation | A recommendation can be executed in a simulated account without real funds. |
| FR9 | Backtesting | Decisions over a historical period are compared with a buy-and-hold baseline. |
| FR10 | Decision journal | Past analyses, recommendations, and simulated trades can be reviewed. |

## Non-functional requirements

| ID | Requirement | Description |
|---|---|---|
| NFR1 | Usability | A non-professional retail user can follow the conclusion and the reasoning, not only raw data. |
| NFR2 | Extensibility | A new agent or connector plugs in with minimal change to the core engine. |
| NFR3 | Transparency | No recommendation without the reasoning that produced it. |
| NFR4 | Performance | An analysis finishes within an agreed time. Long-running work stays off the interaction path so the interface remains usable. The time target is not agreed yet. |
| NFR5 | Reliability | A failed data source or LLM service does not crash the application. The user is told what is unavailable. |
| NFR6 | Security | API keys and user data stay off the client. No real funds. No live trading account. |
| NFR7 | Portability | A web application in common modern browsers. No install. Which browsers are supported is not agreed yet. |
| NFR8 | Safety and compliance | No real trades and no financial advice. Disclaimers state the decision-support and educational purpose. |

## Acceptance checks

Functional checks may use fixed agent responses and fixed connector payloads. Expected outcomes:

| ID | Check | Expected outcome |
|---|---|---|
| FR1 | Add, remove, and select an asset. | The watchlist and the selected asset update correctly. |
| FR2 | Request data through each connector. | Market, on-chain, news, and sentiment inputs are identified and combined. |
| FR3 | Start an analysis with fixed agent responses. | Bullish and bearish cases and rebuttals follow the defined round order. |
| FR4 | Supply a completed debate to the trader agent. | A proposed decision and supporting rationale are returned. |
| FR5 | Supply a proposed decision to risk review. | Position constraints and risk notes are applied before release. |
| FR6 | Open the asset page after analysis. | The action, reasoning, and opposing points are visible together on `/assets/[symbol]`. |
| FR7 | Open the reasoning transcript. | The complete agent exchange can be read in order. |
| FR8 | Simulate a recommendation. | A paper trade is recorded without a live order or real funds. |
| FR9 | Run a historical backtest. | Results and the buy-and-hold baseline use the same asset and period. |
| FR10 | Open the decision journal. | Past analyses, decisions, and paper trades can be retrieved. |

Non-functional checks:

| ID | Check | Expected outcome |
|---|---|---|
| NFR1 | A retail user opens the dashboard, then one asset. | They can find the action and its reasoning on `/assets/[symbol]` without assistance. |
| NFR2 | Add a test connector or agent. | It works without changes to the core workflow. |
| NFR3 | Inspect decisions created from fixed inputs. | Every decision links to its source data and reasoning transcript. |
| NFR4 | Time an analysis and a long-running request. | The agreed time target is met and the interface stays responsive. |
| NFR5 | Make a data provider or the LLM service unavailable. | The user gets a clear error and the application remains usable. |
| NFR6 | Inspect client traffic, configuration, and stored records. | API keys are not exposed and user data is protected. |
| NFR7 | Use the agreed modern browsers. | Core screens and actions work without a local install. |
| NFR8 | Inspect trade paths and screen disclosures. | No live order can be sent. Educational and simulation limits are visible. |
