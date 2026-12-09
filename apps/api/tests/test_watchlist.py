import psycopg
import pytest
from fastapi.testclient import TestClient

from api.db import connect
from api.main import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def empty_watchlist() -> None:
    with connect() as conn:
        conn.execute("DELETE FROM asset")
        conn.commit()


def test_add_remove_and_select_one_asset() -> None:
    added = client.post("/watchlist", json={"symbol": "btc"})
    assert added.status_code == 201
    btc = added.json()
    assert btc["symbol"] == "BTC"
    assert btc["selected"] is False

    listed = client.get("/watchlist")
    assert listed.status_code == 200
    assert listed.json()["assets"] == [btc]

    selected = client.post(f"/watchlist/{btc['id']}/select")
    assert selected.status_code == 200
    assert selected.json()["selected"] is True

    eth = client.post("/watchlist", json={"symbol": "ETH"}).json()
    client.post(f"/watchlist/{eth['id']}/select")
    assets = client.get("/watchlist").json()["assets"]
    by_symbol = {asset["symbol"]: asset for asset in assets}
    assert by_symbol["BTC"]["selected"] is False
    assert by_symbol["ETH"]["selected"] is True

    removed = client.delete(f"/watchlist/{eth['id']}")
    assert removed.status_code == 204
    remaining = client.get("/watchlist").json()["assets"]
    assert [asset["symbol"] for asset in remaining] == ["BTC"]
    assert remaining[0]["selected"] is False


def test_duplicate_symbol_is_rejected() -> None:
    assert client.post("/watchlist", json={"symbol": "SOL"}).status_code == 201
    again = client.post("/watchlist", json={"symbol": "sol"})
    assert again.status_code == 409


def test_blank_symbol_is_rejected() -> None:
    response = client.post("/watchlist", json={"symbol": "   "})
    assert response.status_code == 400


def test_missing_asset_cannot_be_selected() -> None:
    response = client.post("/watchlist/999/select")
    assert response.status_code == 404


def test_store_unavailable(monkeypatch: pytest.MonkeyPatch) -> None:
    def fail() -> None:
        raise psycopg.OperationalError("down")

    monkeypatch.setattr("api.watchlist.connect", fail)
    response = client.get("/watchlist")
    assert response.status_code == 503
