from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from api.connectors.news import NewsItem, default_news_connector
from api.connectors.price import PriceLookupError, PriceQuote, default_price_connector
from api.connectors.sentiment import (
    SentimentLookupError,
    SentimentSnapshot,
    default_sentiment_connector,
)
from api.context import set_news_connector, set_sentiment_connector
from api.main import app
from api.market import set_price_connector
from tests.accounts import prepare_signed_in

client = TestClient(app)


class FixedPriceConnector:
    def __init__(self, quote: PriceQuote | None = None, error: Exception | None = None):
        self._quote = quote
        self._error = error
        self.calls: list[str] = []

    def fetch_quote(self, symbol: str) -> PriceQuote:
        self.calls.append(symbol)
        if self._error is not None:
            raise self._error
        assert self._quote is not None
        return self._quote


@pytest.fixture(autouse=True)
def empty_watchlist_and_reset_connector() -> None:
    prepare_signed_in(client)
    set_price_connector(default_price_connector)
    set_news_connector(default_news_connector)
    set_sentiment_connector(default_sentiment_connector)
    yield
    set_price_connector(default_price_connector)
    set_news_connector(default_news_connector)
    set_sentiment_connector(default_sentiment_connector)


def test_selected_market_returns_quote() -> None:
    asset = client.post("/watchlist", json={"symbol": "BTC"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    connector = FixedPriceConnector(
        PriceQuote(
            symbol="BTC",
            price_usd=50000.5,
            change_24h_percent=1.25,
            as_of=datetime(2026, 12, 9, 10, 0, tzinfo=UTC),
        )
    )
    set_price_connector(connector)

    response = client.get("/market/selected")
    assert response.status_code == 200
    body = response.json()
    assert body["symbol"] == "BTC"
    assert body["price_usd"] == 50000.5
    assert body["change_24h_percent"] == 1.25
    assert body["as_of"].startswith("2026-12-09T10:00:00")
    assert connector.calls == ["BTC"]


def test_selected_market_requires_selection() -> None:
    client.post("/watchlist", json={"symbol": "ETH"})
    response = client.get("/market/selected")
    assert response.status_code == 404


class _BoardPrice:
    def fetch_quote(self, symbol: str) -> PriceQuote:
        price = 50000.0 if symbol.upper() == "BTC" else 3000.0
        return PriceQuote(
            symbol=symbol.upper(),
            price_usd=price,
            change_24h_percent=1.5,
            as_of=datetime(2026, 12, 9, 10, 0, tzinfo=UTC),
        )


class _BoardNews:
    def fetch_news(
        self, symbol: str, *, limit: int = 5, language: str = "en"
    ) -> list[NewsItem]:
        return [
            NewsItem(
                title=f"{symbol} headline",
                url=f"https://example.com/{symbol.lower()}",
                source="Example",
                published_at=datetime(2026, 12, 9, 9, 0, tzinfo=UTC),
            )
        ]


class _BoardSentiment:
    def fetch_sentiment(self, symbol: str) -> SentimentSnapshot:
        if symbol.upper() == "ETH":
            raise SentimentLookupError("no votes")
        return SentimentSnapshot(
            symbol=symbol.upper(),
            votes_up_percent=62.0,
            votes_down_percent=38.0,
            as_of=datetime(2026, 12, 9, 8, 0, tzinfo=UTC),
        )


def test_board_loads_live_rows_beyond_the_selected_asset() -> None:
    btc = client.post("/watchlist", json={"symbol": "btc"}).json()
    client.post("/watchlist", json={"symbol": "ETH"})
    client.post(f"/watchlist/{btc['id']}/select")
    set_price_connector(_BoardPrice())
    set_news_connector(_BoardNews())
    set_sentiment_connector(_BoardSentiment())

    response = client.get("/market/board")
    assert response.status_code == 200
    rows = {row["symbol"]: row for row in response.json()["rows"]}
    assert set(rows) == {"BTC", "ETH"}
    assert rows["BTC"]["price_usd"] == 50000.0
    assert rows["ETH"]["price_usd"] == 3000.0
    assert rows["BTC"]["votes_up_percent"] == 62.0
    assert rows["BTC"]["headlines"][0]["title"] == "BTC headline"
    assert rows["ETH"]["sentiment_error"] == "no votes"
    assert rows["ETH"]["price_error"] is None
    assert "sparkline" not in response.text


def test_selected_market_provider_failure() -> None:
    asset = client.post("/watchlist", json={"symbol": "SOL"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    set_price_connector(FixedPriceConnector(error=PriceLookupError("down")))
    response = client.get("/market/selected")
    assert response.status_code == 503
    assert response.json()["detail"] == "down"
