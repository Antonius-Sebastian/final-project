from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from api.connectors.news import NewsItem, NewsLookupError, default_news_connector
from api.connectors.sentiment import (
    SentimentLookupError,
    SentimentSnapshot,
    default_sentiment_connector,
)
from api.context import set_news_connector, set_sentiment_connector
from api.db import connect
from api.main import app

client = TestClient(app)


class FixedNewsConnector:
    def __init__(
        self, items: list[NewsItem] | None = None, error: Exception | None = None
    ):
        self._items = items or []
        self._error = error
        self.calls: list[str] = []

    def fetch_news(self, symbol: str, *, limit: int = 5) -> list[NewsItem]:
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


@pytest.fixture(autouse=True)
def empty_watchlist_and_reset_connectors() -> None:
    with connect() as conn:
        conn.execute("DELETE FROM asset")
        conn.commit()
    set_news_connector(default_news_connector)
    set_sentiment_connector(default_sentiment_connector)
    yield
    set_news_connector(default_news_connector)
    set_sentiment_connector(default_sentiment_connector)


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
