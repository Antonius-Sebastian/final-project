from datetime import UTC, datetime

import pytest

from api.connectors.onchain import (
    OnChainLookupError,
    message_for_http,
    snapshot_from_payload,
)


def test_http_errors_name_the_problem() -> None:
    assert message_for_http("SOL", 400) == "No on-chain listing for SOL."
    assert (
        message_for_http("SOL", 403)
        == "On-chain metrics for SOL are not in the free Coin Metrics catalog."
    )
    assert message_for_http("BTC", 429) == "On-chain provider returned HTTP 429."


def test_snapshot_uses_the_latest_day_with_metrics() -> None:
    snapshot = snapshot_from_payload(
        "BTC",
        {
            "data": [
                {
                    "asset": "btc",
                    "time": "2026-12-07T00:00:00.000000000Z",
                    "AdrActCnt": "1",
                    "TxCnt": "2",
                    "TxTfrCnt": "3",
                },
                {
                    "asset": "btc",
                    "time": "2026-12-08T00:00:00.000000000Z",
                    "AdrActCnt": "680881",
                    "TxCnt": "471624",
                    "TxTfrCnt": None,
                },
            ]
        },
    )
    assert snapshot.symbol == "BTC"
    assert snapshot.as_of == datetime(2026, 12, 8, tzinfo=UTC)
    assert [(metric.label, metric.value) for metric in snapshot.metrics] == [
        ("Active addresses", 680881.0),
        ("Transactions", 471624.0),
    ]


def test_snapshot_rejects_an_empty_series() -> None:
    with pytest.raises(OnChainLookupError, match="No on-chain series for ADA"):
        snapshot_from_payload("ADA", {"data": []})
