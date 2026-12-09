from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from api.connectors.price import PriceLookupError, PriceQuote, default_price_connector
from api.db import connect
from api.main import app
from api.market import set_price_connector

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
    with connect() as conn:
        conn.execute("DELETE FROM asset")
        conn.commit()
    set_price_connector(default_price_connector)
    yield
    set_price_connector(default_price_connector)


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


def test_selected_market_provider_failure() -> None:
    asset = client.post("/watchlist", json={"symbol": "SOL"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    set_price_connector(FixedPriceConnector(error=PriceLookupError("down")))
    response = client.get("/market/selected")
    assert response.status_code == 503
    assert response.json()["detail"] == "down"
