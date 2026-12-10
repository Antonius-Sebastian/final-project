from datetime import UTC, datetime, timedelta

from api.connectors.price import DailyClose
from api.technical import technical_from_closes, technical_lines


def _closes(count: int) -> list[DailyClose]:
    start = datetime(2026, 11, 1, tzinfo=UTC)
    return [
        DailyClose(at=start + timedelta(days=index), price_usd=100.0 + index)
        for index in range(count)
    ]


def test_indicators_from_a_full_month() -> None:
    snapshot = technical_from_closes(_closes(31), spot=120.0)
    assert snapshot.return_7d_percent is not None
    assert snapshot.return_30d_percent is not None
    assert snapshot.distance_sma7_percent is not None
    assert snapshot.distance_sma30_percent is not None
    assert snapshot.error is None
    # Last close is 130, close 7 days earlier is 123.
    assert snapshot.return_7d_percent == (130 - 123) / 123 * 100


def test_short_series_leaves_indicators_unavailable() -> None:
    snapshot = technical_from_closes(_closes(5), spot=104.0)
    assert snapshot.return_7d_percent is None
    assert snapshot.return_30d_percent is None
    assert snapshot.distance_sma7_percent is None
    assert snapshot.distance_sma30_percent is None
    assert "unavailable" in technical_lines(snapshot)[0]


def test_missing_spot_skips_distances_only() -> None:
    snapshot = technical_from_closes(_closes(31), spot=None)
    assert snapshot.return_7d_percent is not None
    assert snapshot.distance_sma7_percent is None
    assert snapshot.distance_sma30_percent is None
