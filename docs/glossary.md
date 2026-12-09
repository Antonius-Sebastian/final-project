# Glossary

Names for this product. Use these in code, issues, and UI. The words under "Avoid" are the same idea with a different label.

**Asset**:
A cryptocurrency the user can track and analyse.
_Avoid_: coin, token, ticker, symbol (those may appear as fields, not as the thing itself)

**Watchlist**:
The set of assets a user is tracking.
_Avoid_: portfolio, favourites

**Connector**:
A replaceable component that fetches one category of external data.
_Avoid_: adapter, integration, provider client (the external service is a provider; the code that talks to it is a connector)

**Analysis**:
One run of data collection and debate for one selected asset.
_Avoid_: scan, signal generation

**Debate**:
The ordered exchange between the bullish agent and the bearish agent, including rebuttals.
_Avoid_: chat, conversation, vote

**Bullish agent**:
The agent that argues the case for the asset.
_Avoid_: long agent, buyer

**Bearish agent**:
The agent that argues the case against the asset.
_Avoid_: short agent, seller

**Trader agent**:
The agent that turns a closed debate into a proposed decision and a rationale.
_Avoid_: portfolio manager, judge

**Risk-management agent**:
The agent that reviews a proposed decision and may constrain it before release.
_Avoid_: risk manager bot, compliance agent

**Recommendation**:
The final proposed action after trader synthesis and risk-management review, shown with its reasoning.
_Avoid_: signal, advice, order

**Transcript**:
The full agent exchange for one analysis, in debate order.
_Avoid_: log, chat history

**Paper trade**:
A simulated execution of a recommendation. No real funds and no live order.
_Avoid_: order, fill, live trade

**Backtest**:
A replay of decisions over a historical period, compared with buy-and-hold on the same asset and period.
_Avoid_: performance claim, benchmark run

**Buy-and-hold**:
The baseline strategy a backtest is compared against.
_Avoid_: market, index

**Journal**:
The record of past analyses, recommendations, and paper trades.
_Avoid_: history page, audit log
