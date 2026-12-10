from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from api.connectors.news import NewsItem, NewsLookupError, default_news_connector
from api.connectors.onchain import (
    OnChainLookupError,
    OnChainMetric,
    OnChainSnapshot,
    default_onchain_connector,
)
from api.connectors.price import default_price_connector
from api.connectors.sentiment import (
    SentimentLookupError,
    SentimentSnapshot,
    default_sentiment_connector,
)
from api.context import (
    set_context_price_connector,
    set_news_connector,
    set_onchain_connector,
    set_sentiment_connector,
)
from api.main import app
from api.technical import reset_history_connector, set_history_connector
from tests.accounts import prepare_signed_in
from tests.fakes import QuietHistory, QuietPrice

client = TestClient(app)


class FixedNewsConnector:
    def __init__(
        self, items: list[NewsItem] | None = None, error: Exception | None = None
    ):
        self._items = items or []
        self._error = error
        self.calls: list[str] = []

    def fetch_news(
        self, symbol: str, *, limit: int = 5, language: str = "en"
    ) -> list[NewsItem]:
        self.calls.append(symbol)
        if self._error is not None:
            raise self._error
        return self._items[:limit]


class FixedSentimentConnector:
    def __init__(
        self,
        snapshot: SentimentSnapshot | None = None,
        error: Exception | None = None,
    ):
        self._snapshot = snapshot
        self._error = error
        self.calls: list[str] = []

    def fetch_sentiment(self, symbol: str) -> SentimentSnapshot:
        self.calls.append(symbol)
        if self._error is not None:
            raise self._error
        assert self._snapshot is not None
        return self._snapshot


class FixedOnChainConnector:
    def __init__(
        self,
        snapshot: OnChainSnapshot | None = None,
        error: Exception | None = None,
    ):
        self._snapshot = snapshot
        self._error = error
        self.calls: list[str] = []

    def fetch_onchain(self, symbol: str) -> OnChainSnapshot:
        self.calls.append(symbol)
        if self._error is not None:
            raise self._error
        assert self._snapshot is not None
        return self._snapshot


_ONCHAIN = OnChainSnapshot(
    symbol="BTC",
    metrics=(
        OnChainMetric(label="Active addresses", value=680881.0),
        OnChainMetric(label="Transactions", value=471624.0),
        OnChainMetric(label="Transfers", value=828679.0),
    ),
    as_of=datetime(2026, 12, 8, tzinfo=UTC),
)


@pytest.fixture(autouse=True)
def empty_watchlist_and_reset_connectors() -> None:
    prepare_signed_in(client)
    set_news_connector(default_news_connector)
    set_sentiment_connector(default_sentiment_connector)
    set_onchain_connector(FixedOnChainConnector(_ONCHAIN))
    set_context_price_connector(QuietPrice())
    set_history_connector(QuietHistory())
    yield
    set_news_connector(default_news_connector)
    set_sentiment_connector(default_sentiment_connector)
    set_onchain_connector(default_onchain_connector)
    set_context_price_connector(default_price_connector)
    reset_history_connector()


def test_selected_context_returns_news_and_sentiment() -> None:
    asset = client.post("/watchlist", json={"symbol": "BTC"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    news = FixedNewsConnector(
        [
            NewsItem(
                title="Bitcoin steadies",
                url="https://example.com/btc",
                source="Example",
                published_at=datetime(2026, 12, 9, 10, 0, tzinfo=UTC),
            )
        ]
    )
    sentiment = FixedSentimentConnector(
        SentimentSnapshot(
            symbol="BTC",
            votes_up_percent=70.0,
            votes_down_percent=30.0,
            as_of=datetime(2026, 12, 9, 11, 0, tzinfo=UTC),
        )
    )
    set_news_connector(news)
    set_sentiment_connector(sentiment)

    response = client.get("/context/selected")
    assert response.status_code == 200
    body = response.json()
    assert body["symbol"] == "BTC"
    assert body["news"]["error"] is None
    assert body["news"]["items"] == [
        {
            "title": "Bitcoin steadies",
            "url": "https://example.com/btc",
            "source": "Example",
            "published_at": "2026-12-09T10:00:00Z",
        }
    ]
    assert body["sentiment"] == {
        "votes_up_percent": 70.0,
        "votes_down_percent": 30.0,
        "as_of": "2026-12-09T11:00:00Z",
        "error": None,
    }
    assert body["onchain"]["error"] is None
    assert body["onchain"]["as_of"] == "2026-12-08T00:00:00Z"
    assert body["onchain"]["metrics"] == [
        {"label": "Active addresses", "value": 680881.0},
        {"label": "Transactions", "value": 471624.0},
        {"label": "Transfers", "value": 828679.0},
    ]
    assert news.calls == ["BTC"]
    assert sentiment.calls == ["BTC"]


def test_selected_context_requires_selection() -> None:
    client.post("/watchlist", json={"symbol": "ETH"})
    response = client.get("/context/selected")
    assert response.status_code == 404


def test_selected_context_partial_provider_failures() -> None:
    asset = client.post("/watchlist", json={"symbol": "SOL"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    set_news_connector(FixedNewsConnector(error=NewsLookupError("news down")))
    set_sentiment_connector(
        FixedSentimentConnector(error=SentimentLookupError("sentiment down"))
    )

    response = client.get("/context/selected")
    assert response.status_code == 200
    body = response.json()
    assert body["symbol"] == "SOL"
    assert body["news"]["items"] == []
    assert body["news"]["error"] == "news down"
    assert body["sentiment"]["votes_up_percent"] is None
    assert body["sentiment"]["error"] == "sentiment down"
    assert body["onchain"]["error"] is None
    assert body["onchain"]["metrics"][0]["label"] == "Active addresses"


def test_onchain_failure_keeps_news_and_sentiment() -> None:
    asset = client.post("/watchlist", json={"symbol": "SOL"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    news = FixedNewsConnector(
        [
            NewsItem(
                title="Solana note",
                url="https://example.com/sol",
                source="Example",
                published_at=datetime(2026, 12, 9, 8, 0, tzinfo=UTC),
            )
        ]
    )
    set_news_connector(news)
    set_sentiment_connector(
        FixedSentimentConnector(
            SentimentSnapshot(
                symbol="SOL",
                votes_up_percent=55.0,
                votes_down_percent=45.0,
                as_of=datetime(2026, 12, 9, 8, 30, tzinfo=UTC),
            )
        )
    )
    set_onchain_connector(
        FixedOnChainConnector(error=OnChainLookupError("on-chain down"))
    )

    response = client.get("/context/selected")
    assert response.status_code == 200
    body = response.json()
    assert body["news"]["error"] is None
    assert body["news"]["items"][0]["title"] == "Solana note"
    assert body["sentiment"]["error"] is None
    assert body["sentiment"]["votes_up_percent"] == 55.0
    assert body["onchain"]["metrics"] == []
    assert body["onchain"]["error"] == "on-chain down"
