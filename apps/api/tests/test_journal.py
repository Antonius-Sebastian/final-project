import json
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from api.analysis import (
    reset_latest_analysis,
    set_analysis_news_connector,
    set_analysis_price_connector,
    set_analysis_sentiment_connector,
    set_llm_client,
)
from api.connectors.news import NewsItem, default_news_connector
from api.connectors.price import PriceQuote, default_price_connector
from api.connectors.sentiment import SentimentSnapshot, default_sentiment_connector
from api.db import LOCAL_USER_ID, connect
from api.llm import default_llm_client
from api.main import app
from api.paper_trades import (
    STARTING_CASH_USD,
    set_paper_trade_price_connector,
)

client = TestClient(app)


class ScriptedLlm:
    def __init__(self, replies: list[str]) -> None:
        self._replies = list(replies)

    def complete(self, *, system: str, user: str) -> str:
        if not self._replies:
            raise AssertionError("Unexpected extra LLM call")
        return self._replies.pop(0)


class FixedPrice:
    def __init__(self, price: float = 100.0) -> None:
        self._price = price

    def fetch_quote(self, symbol: str) -> PriceQuote:
        return PriceQuote(
            symbol=symbol.upper(),
            price_usd=self._price,
            change_24h_percent=1.5,
            as_of=datetime(2026, 12, 9, 12, 0, tzinfo=UTC),
        )


class FixedNews:
    def fetch_news(self, symbol: str, *, limit: int = 5) -> list[NewsItem]:
        return [
            NewsItem(
                title=f"{symbol} headline",
                url="https://example.com/n",
                source="Example",
                published_at=datetime(2026, 12, 9, 9, 0, tzinfo=UTC),
            )
        ]


class FixedSentiment:
    def fetch_sentiment(self, symbol: str) -> SentimentSnapshot:
        return SentimentSnapshot(
            symbol=symbol.upper(),
            votes_up_percent=60.0,
            votes_down_percent=40.0,
            as_of=datetime(2026, 12, 9, 11, 0, tzinfo=UTC),
        )


def _scripted_replies(*, action: str = "buy", size: float = 10.0) -> list[str]:
    return [
        "Bullish opening.",
        "Bearish opening.",
        "Bullish rebuttal.",
        "Bearish rebuttal.",
        json.dumps(
            {
                "action": action,
                "rationale": f"Trader proposes {action}.",
                "bullish_points": ["Demand"],
                "bearish_points": ["Risk"],
            }
        ),
        json.dumps(
            {
                "action": action,
                "rationale": f"Risk allows {action}.",
                "position_size_percent": size,
                "stop_loss_percent": 5,
                "take_profit_percent": 10,
                "risk_to_reward": 2,
                "risk_notes": "Sized for simulation.",
            }
        ),
    ]


def _run_analysis(*, action: str = "buy", size: float = 10.0) -> None:
    set_llm_client(ScriptedLlm(_scripted_replies(action=action, size=size)))
    set_analysis_price_connector(FixedPrice())
    set_analysis_news_connector(FixedNews())
    set_analysis_sentiment_connector(FixedSentiment())
    set_paper_trade_price_connector(FixedPrice())
    response = client.post("/analysis/selected")
    assert response.status_code == 201


@pytest.fixture(autouse=True)
def reset_state() -> None:
    with connect() as conn:
        conn.execute("DELETE FROM paper_trade")
        conn.execute("DELETE FROM analysis_run")
        conn.execute("DELETE FROM asset")
        conn.execute(
            "UPDATE paper_account SET cash_usd = %s WHERE user_id = %s",
            (STARTING_CASH_USD, LOCAL_USER_ID),
        )
        conn.commit()
    set_llm_client(default_llm_client)
    set_analysis_price_connector(default_price_connector)
    set_analysis_news_connector(default_news_connector)
    set_analysis_sentiment_connector(default_sentiment_connector)
    set_paper_trade_price_connector(default_price_connector)
    reset_latest_analysis()
    yield
    set_llm_client(default_llm_client)
    set_analysis_price_connector(default_price_connector)
    set_analysis_news_connector(default_news_connector)
    set_analysis_sentiment_connector(default_sentiment_connector)
    set_paper_trade_price_connector(default_price_connector)
    reset_latest_analysis()


def test_journal_empty() -> None:
    response = client.get("/journal")
    assert response.status_code == 200
    body = response.json()
    assert body["analyses"] == []
    assert body["paper_trades"] == []
    assert body["cash_usd"] == STARTING_CASH_USD


def test_journal_lists_analyses_and_paper_trades() -> None:
    asset = client.post("/watchlist", json={"symbol": "BTC"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    _run_analysis(action="buy", size=10)
    trade = client.post("/paper-trades/selected")
    assert trade.status_code == 201

    response = client.get("/journal")
    assert response.status_code == 200
    body = response.json()
    assert len(body["analyses"]) == 1
    analysis = body["analyses"][0]
    assert analysis["symbol"] == "BTC"
    assert analysis["recommendation"]["action"] == "buy"
    assert analysis["recommendation"]["rationale"] == "Risk allows buy."
    assert analysis["id"] is not None
    assert analysis["created_at"] is not None
    assert [turn["role"] for turn in analysis["transcript"]][:2] == [
        "bullish",
        "bearish",
    ]
    assert len(body["paper_trades"]) == 1
    assert body["paper_trades"][0]["symbol"] == "BTC"
    assert body["paper_trades"][0]["action"] == "buy"
    assert body["cash_usd"] < STARTING_CASH_USD


def test_analysis_is_persisted_for_journal() -> None:
    asset = client.post("/watchlist", json={"symbol": "ETH"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    _run_analysis(action="hold", size=0)
    _run_analysis(action="buy", size=5)

    response = client.get("/journal")
    assert response.status_code == 200
    analyses = response.json()["analyses"]
    assert len(analyses) == 2
    assert [item["recommendation"]["action"] for item in analyses] == ["buy", "hold"]
