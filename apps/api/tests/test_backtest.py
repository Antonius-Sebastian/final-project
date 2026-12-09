from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from api.backtest import set_backtest_history_connector
from api.connectors.price import (
    CoinGeckoPriceConnector,
    DailyClose,
    PriceLookupError,
    daily_closes_from_market_chart,
    daily_closes_from_samples,
)
from api.db import LOCAL_USER_ID, connect
from api.main import app
from api.paper_trades import STARTING_CASH_USD

client = TestClient(app)

DISCLAIMER = (
    "Educational decision-support only. Not financial advice. "
    "No live orders and no real funds."
)


class FixedHistory:
    def __init__(self, closes: list[DailyClose]) -> None:
        self._closes = closes
        self.calls: list[tuple[str, int]] = []

    def fetch_daily_closes(self, symbol: str, *, days: int) -> list[DailyClose]:
        self.calls.append((symbol, days))
        return list(self._closes)


class BrokenHistory:
    def fetch_daily_closes(self, symbol: str, *, days: int) -> list[DailyClose]:
        raise PriceLookupError("Price provider returned HTTP 429.")


def _closes(*prices: float) -> list[DailyClose]:
    return [
        DailyClose(
            at=datetime(2026, 1, day, tzinfo=UTC),
            price_usd=price,
        )
        for day, price in enumerate(prices, start=1)
    ]


def _select(symbol: str = "BTC") -> None:
    asset = client.post("/watchlist", json={"symbol": symbol})
    assert asset.status_code == 201
    selected = client.post(f"/watchlist/{asset.json()['id']}/select")
    assert selected.status_code == 200


def _trade(
    *,
    action: str,
    size: float,
    quantity: float,
    at: datetime,
    symbol: str = "BTC",
    price: float = 100.0,
) -> None:
    with connect() as conn:
        conn.execute(
            """
            INSERT INTO paper_trade (
                user_id, symbol, action, entry_price_usd, position_size_percent,
                quantity, notional_usd, recommendation_rationale, status,
                disclaimer, created_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                LOCAL_USER_ID,
                symbol,
                action,
                price,
                size,
                quantity,
                quantity * price,
                "Recorded decision.",
                "open" if quantity else "skipped",
                DISCLAIMER,
                at,
            ),
        )
        conn.commit()


def _cash() -> float:
    with connect() as conn:
        row = conn.execute(
            "SELECT cash_usd FROM paper_account WHERE user_id = %s",
            (LOCAL_USER_ID,),
        ).fetchone()
    assert row is not None
    return float(row["cash_usd"])


@pytest.fixture(autouse=True)
def reset_state():
    with connect() as conn:
        conn.execute("DELETE FROM backtest_run")
        conn.execute("DELETE FROM paper_trade")
        conn.execute("DELETE FROM analysis_run")
        conn.execute("DELETE FROM asset")
        conn.execute(
            "UPDATE paper_account SET cash_usd = %s WHERE user_id = %s",
            (STARTING_CASH_USD, LOCAL_USER_ID),
        )
        conn.commit()
    set_backtest_history_connector(CoinGeckoPriceConnector())
    yield
    set_backtest_history_connector(CoinGeckoPriceConnector())


def test_daily_closes_keep_the_last_sample_of_each_utc_day() -> None:
    samples = [
        (datetime(2026, 1, 1, 1, tzinfo=UTC), 10.0),
        (datetime(2026, 1, 1, 23, tzinfo=UTC), 12.0),
        (datetime(2026, 1, 2, 0, 30, tzinfo=UTC), 15.0),
        (datetime(2026, 1, 2, 1, tzinfo=UTC), -1.0),
    ]
    closes = daily_closes_from_samples(samples)
    assert [(close.at, close.price_usd) for close in closes] == [
        (datetime(2026, 1, 1, 23, tzinfo=UTC), 12.0),
        (datetime(2026, 1, 2, 0, 30, tzinfo=UTC), 15.0),
    ]

    parsed = daily_closes_from_market_chart(
        {
            "prices": [
                [int(datetime(2026, 1, 1, 1, tzinfo=UTC).timestamp() * 1000), 10],
                [int(datetime(2026, 1, 1, 23, tzinfo=UTC).timestamp() * 1000), 12],
                ["bad"],
                [int(datetime(2026, 1, 2, 0, 30, tzinfo=UTC).timestamp() * 1000), 15],
            ]
        }
    )
    assert [close.price_usd for close in parsed] == [12.0, 15.0]
    with pytest.raises(PriceLookupError):
        daily_closes_from_market_chart({})


def test_backtest_requires_a_selected_asset() -> None:
    assert client.get("/backtests/selected").status_code == 404
    assert client.post("/backtests/selected", json={"days": 30}).status_code == 404
    invalid = client.post("/backtests/selected", json={"days": 14})
    assert invalid.status_code == 422


def test_backtest_replays_trades_on_the_same_period_as_buy_and_hold() -> None:
    history = FixedHistory(_closes(100, 110, 90, 120))
    set_backtest_history_connector(history)
    _select("BTC")
    _trade(
        action="hold",
        size=0,
        quantity=0,
        at=datetime(2026, 1, 2, 12, tzinfo=UTC),
    )
    _trade(
        action="buy",
        size=50,
        quantity=0,
        at=datetime(2026, 1, 1, 12, tzinfo=UTC),
    )
    _trade(
        action="buy",
        size=50,
        quantity=50,
        at=datetime(2026, 1, 1, 12, tzinfo=UTC),
    )
    with connect() as conn:
        conn.execute(
            "UPDATE paper_account SET cash_usd = %s WHERE user_id = %s",
            (8_000.0, LOCAL_USER_ID),
        )
        conn.commit()

    response = client.post("/backtests/selected", json={"days": 30})
    assert response.status_code == 201
    body = response.json()
    assert history.calls == [("BTC", 30)]
    assert body["symbol"] == "BTC"
    assert body["days"] == 30
    assert body["decisions_in_period"] == 1
    assert body["period_start"].startswith("2026-01-01")
    assert body["period_end"].startswith("2026-01-04")
    assert body["disclaimer"] == DISCLAIMER
    strategy = body["strategy"]
    baseline = body["buy_and_hold"]
    assert strategy["trade_count"] == 1
    assert strategy["win_rate_percent"] is None
    assert strategy["ending_equity_usd"] == pytest.approx(11_000)
    assert strategy["return_percent"] == pytest.approx(10)
    assert strategy["max_drawdown_percent"] == pytest.approx(1000 / 10500 * 100)
    assert baseline["trade_count"] == 1
    assert baseline["win_rate_percent"] == pytest.approx(100)
    assert baseline["ending_equity_usd"] == pytest.approx(12_000)
    assert baseline["return_percent"] == pytest.approx(20)
    assert baseline["max_drawdown_percent"] == pytest.approx(2000 / 11000 * 100)
    assert strategy["sharpe_ratio"] is not None
    assert baseline["sharpe_ratio"] is not None
    assert strategy["sharpe_ratio"] != pytest.approx(baseline["sharpe_ratio"])
    assert _cash() == pytest.approx(8_000)

    loaded = client.get("/backtests/selected")
    assert loaded.status_code == 200
    assert loaded.json()["id"] == body["id"]


def test_fill_uses_the_close_at_or_before_the_decision() -> None:
    history = FixedHistory(_closes(100, 110, 121))
    set_backtest_history_connector(history)
    _select()
    _trade(
        action="buy",
        size=10,
        quantity=1,
        at=datetime(2026, 1, 1, 18, tzinfo=UTC),
    )
    _trade(
        action="buy",
        size=10,
        quantity=1,
        at=datetime(2026, 1, 4, tzinfo=UTC),
    )

    response = client.post("/backtests/selected", json={"days": 7})
    assert response.status_code == 201
    body = response.json()
    assert body["decisions_in_period"] == 1
    assert body["strategy"]["ending_equity_usd"] == pytest.approx(10_210)
    assert body["strategy"]["trade_count"] == 1
    assert body["buy_and_hold"]["ending_equity_usd"] == pytest.approx(12_100)


def test_no_decisions_stay_in_cash_on_the_same_closes() -> None:
    set_backtest_history_connector(FixedHistory(_closes(100, 200)))
    _select()
    response = client.post("/backtests/selected", json={"days": 90})
    assert response.status_code == 201
    body = response.json()
    strategy = body["strategy"]
    baseline = body["buy_and_hold"]
    assert body["decisions_in_period"] == 0
    assert strategy["ending_equity_usd"] == pytest.approx(10_000)
    assert strategy["return_percent"] == pytest.approx(0)
    assert strategy["win_rate_percent"] is None
    assert strategy["max_drawdown_percent"] == pytest.approx(0)
    assert strategy["sharpe_ratio"] is None
    assert strategy["trade_count"] == 0
    assert baseline["ending_equity_usd"] == pytest.approx(20_000)
    assert baseline["return_percent"] == pytest.approx(100)
    assert baseline["win_rate_percent"] == pytest.approx(100)
    assert baseline["trade_count"] == 1
    assert baseline["sharpe_ratio"] is None
    assert body["period_start"].startswith("2026-01-01")
    assert body["period_end"].startswith("2026-01-02")


def test_closed_sell_win_rate_and_unfilled_sell() -> None:
    set_backtest_history_connector(FixedHistory(_closes(100, 150)))
    _select()
    _trade(
        action="buy",
        size=100,
        quantity=100,
        at=datetime(2026, 1, 1, tzinfo=UTC),
    )
    _trade(
        action="sell",
        size=100,
        quantity=100,
        at=datetime(2026, 1, 2, tzinfo=UTC),
    )
    response = client.post("/backtests/selected", json={"days": 7})
    assert response.status_code == 201
    strategy = response.json()["strategy"]
    assert strategy["trade_count"] == 2
    assert strategy["win_rate_percent"] == pytest.approx(100)
    assert strategy["ending_equity_usd"] == pytest.approx(15_000)
    assert response.json()["buy_and_hold"]["trade_count"] == 1

    with connect() as conn:
        conn.execute("DELETE FROM paper_trade")
        conn.commit()
    _trade(
        action="sell",
        size=50,
        quantity=1,
        at=datetime(2026, 1, 2, tzinfo=UTC),
    )
    flat = client.post("/backtests/selected", json={"days": 7})
    assert flat.status_code == 201
    assert flat.json()["decisions_in_period"] == 1
    assert flat.json()["strategy"]["trade_count"] == 0
    assert flat.json()["strategy"]["win_rate_percent"] is None
    assert flat.json()["strategy"]["ending_equity_usd"] == pytest.approx(10_000)


def test_flat_sell_is_not_a_win() -> None:
    set_backtest_history_connector(FixedHistory(_closes(100, 100)))
    _select()
    _trade(
        action="buy",
        size=100,
        quantity=100,
        at=datetime(2026, 1, 1, tzinfo=UTC),
    )
    _trade(
        action="sell",
        size=100,
        quantity=100,
        at=datetime(2026, 1, 2, tzinfo=UTC),
    )
    response = client.post("/backtests/selected", json={"days": 30})
    assert response.status_code == 201
    strategy = response.json()["strategy"]
    assert strategy["win_rate_percent"] == pytest.approx(0)
    assert strategy["ending_equity_usd"] == pytest.approx(10_000)
    assert response.json()["buy_and_hold"]["win_rate_percent"] == pytest.approx(0)


def test_history_failure_does_not_save_a_run() -> None:
    set_backtest_history_connector(BrokenHistory())
    _select()
    failed = client.post("/backtests/selected", json={"days": 30})
    assert failed.status_code == 503
    assert failed.json()["detail"] == "Price provider returned HTTP 429."
    assert client.get("/backtests/selected").status_code == 404

    set_backtest_history_connector(FixedHistory(_closes(100)))
    short = client.post("/backtests/selected", json={"days": 30})
    assert short.status_code == 503
    assert short.json()["detail"] == "Not enough daily prices to backtest this period."
    assert _cash() == pytest.approx(STARTING_CASH_USD)


def test_get_returns_the_latest_run_for_the_selected_asset() -> None:
    set_backtest_history_connector(FixedHistory(_closes(100, 110)))
    _select("BTC")
    _select("ETH")
    eth = client.post("/backtests/selected", json={"days": 7})
    assert eth.status_code == 201
    btc_asset = client.get("/watchlist").json()["assets"]
    btc = next(asset for asset in btc_asset if asset["symbol"] == "BTC")
    client.post(f"/watchlist/{btc['id']}/select")
    missing = client.get("/backtests/selected")
    assert missing.status_code == 404
    assert missing.json()["detail"] == "No backtest has been run for BTC."
    saved = client.post("/backtests/selected", json={"days": 90})
    assert saved.status_code == 201
    assert saved.json()["symbol"] == "BTC"
    assert client.get("/backtests/selected").json()["id"] == saved.json()["id"]
