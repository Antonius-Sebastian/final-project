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
from api.llm import default_llm_client
from api.main import app
from api.paper_trades import (
    STARTING_CASH_USD,
    set_paper_trade_price_connector,
)
from api.technical import reset_history_connector, set_history_connector
from tests.accounts import prepare_signed_in
from tests.fakes import QuietHistory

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
    def fetch_news(
        self, symbol: str, *, limit: int = 5, language: str = "en"
    ) -> list[NewsItem]:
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


def _replies(*, action: str, size: float) -> list[str]:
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
                "rationale": f"Risk accepts {action}.",
                "position_size_percent": size,
                "stop_loss_percent": 5,
                "take_profit_percent": 10,
                "risk_to_reward": 2,
                "risk_notes": "Sim only.",
            }
        ),
    ]


def _run_analysis(*, action: str, size: float) -> None:
    set_llm_client(ScriptedLlm(_replies(action=action, size=size)))
    set_analysis_price_connector(FixedPrice())
    set_analysis_news_connector(FixedNews())
    set_analysis_sentiment_connector(FixedSentiment())
    set_paper_trade_price_connector(FixedPrice())
    response = client.post("/analysis/selected")
    assert response.status_code == 202


@pytest.fixture(autouse=True)
def reset_state() -> None:
    prepare_signed_in(client)
    set_llm_client(default_llm_client)
    set_analysis_price_connector(default_price_connector)
    set_analysis_news_connector(default_news_connector)
    set_analysis_sentiment_connector(default_sentiment_connector)
    set_paper_trade_price_connector(default_price_connector)
    set_history_connector(QuietHistory())
    reset_latest_analysis()
    yield
    set_llm_client(default_llm_client)
    set_analysis_price_connector(default_price_connector)
    set_analysis_news_connector(default_news_connector)
    set_analysis_sentiment_connector(default_sentiment_connector)
    set_paper_trade_price_connector(default_price_connector)
    reset_history_connector()
    reset_latest_analysis()


def test_paper_trade_buy_from_recommendation() -> None:
    asset = client.post("/watchlist", json={"symbol": "BTC"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    _run_analysis(action="buy", size=10)

    response = client.post("/paper-trades/selected")
    assert response.status_code == 201
    body = response.json()
    assert body["symbol"] == "BTC"
    assert body["action"] == "buy"
    assert body["entry_price_usd"] == 100.0
    assert body["position_size_percent"] == 10
    assert body["notional_usd"] == 1000.0
    assert body["quantity"] == 10.0
    assert body["status"] == "open"
    assert body["cash_usd_after"] == 9000.0
    assert "Not financial advice" in body["disclaimer"]
    assert "No live orders" in body["disclaimer"]
    saved = client.get("/analysis/selected")
    assert body["analysis_id"] == saved.json()["id"]

    listed = client.get("/paper-trades")
    assert listed.status_code == 200
    listing = listed.json()
    assert listing["cash_usd"] == 9000.0
    assert len(listing["trades"]) == 1
    assert listing["trades"][0]["id"] == body["id"]


def test_paper_trade_hold_is_skipped() -> None:
    asset = client.post("/watchlist", json={"symbol": "ETH"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    _run_analysis(action="hold", size=0)

    response = client.post("/paper-trades/selected")
    assert response.status_code == 201
    body = response.json()
    assert body["action"] == "hold"
    assert body["quantity"] == 0
    assert body["notional_usd"] == 0
    assert body["status"] == "skipped"
    assert body["cash_usd_after"] == STARTING_CASH_USD


def test_paper_trade_sell_requires_open_long() -> None:
    asset = client.post("/watchlist", json={"symbol": "SOL"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    _run_analysis(action="sell", size=100)

    response = client.post("/paper-trades/selected")
    assert response.status_code == 400
    assert "open long" in response.json()["detail"]


def test_paper_trade_sell_reduces_long() -> None:
    asset = client.post("/watchlist", json={"symbol": "BTC"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    _run_analysis(action="buy", size=10)
    assert client.post("/paper-trades/selected").status_code == 201

    _run_analysis(action="sell", size=50)
    response = client.post("/paper-trades/selected")
    assert response.status_code == 201
    body = response.json()
    assert body["action"] == "sell"
    assert body["quantity"] == 5.0
    assert body["notional_usd"] == 500.0
    assert body["cash_usd_after"] == 9500.0
    assert body["status"] == "open"


def test_paper_trade_requires_matching_analysis() -> None:
    asset = client.post("/watchlist", json={"symbol": "BTC"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    missing = client.post("/paper-trades/selected")
    assert missing.status_code == 404

    _run_analysis(action="buy", size=5)
    other = client.post("/watchlist", json={"symbol": "ETH"}).json()
    client.post(f"/watchlist/{other['id']}/select")
    mismatched = client.post("/paper-trades/selected")
    assert mismatched.status_code == 404
    assert "ETH" in mismatched.json()["detail"]
