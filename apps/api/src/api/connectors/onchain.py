"""On-chain connector. Temporary provider: Coin Metrics community."""

from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Protocol

_METRICS = (
    ("AdrActCnt", "Active addresses"),
    ("TxCnt", "Transactions"),
    ("TxTfrCnt", "Transfers"),
)


class OnChainLookupError(Exception):
    """The provider could not return on-chain data for the asset."""


@dataclass(frozen=True)
class OnChainMetric:
    label: str
    value: float


@dataclass(frozen=True)
class OnChainSnapshot:
    symbol: str
    metrics: tuple[OnChainMetric, ...]
    as_of: datetime


class OnChainConnector(Protocol):
    def fetch_onchain(self, symbol: str) -> OnChainSnapshot: ...


def message_for_http(symbol: str, code: int) -> str:
    if code == 400:
        return f"No on-chain listing for {symbol}."
    if code == 403:
        return (
            f"On-chain metrics for {symbol} are not in the free Coin Metrics catalog."
        )
    return f"On-chain provider returned HTTP {code}."


def _parse_time(value: object) -> datetime | None:
    if not isinstance(value, str) or not value:
        return None
    text = value.strip().replace("Z", "+00:00")
    if "." in text:
        head, rest = text.split(".", 1)
        digits: list[str] = []
        index = 0
        while index < len(rest) and rest[index].isdigit() and len(digits) < 6:
            digits.append(rest[index])
            index += 1
        while index < len(rest) and rest[index].isdigit():
            index += 1
        text = (
            f"{head}.{''.join(digits)}{rest[index:]}"
            if digits
            else f"{head}{rest[index:]}"
        )
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=UTC)
    return parsed


def _number(value: object) -> float | None:
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        try:
            return float(value)
        except ValueError:
            return None
    return None


def _metrics_from_row(row: dict) -> tuple[OnChainMetric, ...]:
    metrics: list[OnChainMetric] = []
    for key, label in _METRICS:
        value = _number(row.get(key))
        if value is None:
            continue
        metrics.append(OnChainMetric(label=label, value=value))
    return tuple(metrics)


def snapshot_from_payload(symbol: str, payload: dict) -> OnChainSnapshot:
    rows = payload.get("data")
    if not isinstance(rows, list):
        raise OnChainLookupError(f"No on-chain series for {symbol}.")
    parsed: list[tuple[datetime, dict]] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        at = _parse_time(row.get("time"))
        if at is None:
            continue
        parsed.append((at, row))
    parsed.sort(key=lambda item: item[0])
    for at, row in reversed(parsed):
        metrics = _metrics_from_row(row)
        if metrics:
            return OnChainSnapshot(symbol=symbol, metrics=metrics, as_of=at)
    raise OnChainLookupError(f"No on-chain series for {symbol}.")


class CoinMetricsOnChainConnector:
    """Fetches daily activity from the Coin Metrics community API. No API key."""

    def __init__(
        self,
        *,
        base_url: str = "https://community-api.coinmetrics.io/v4",
        timeout_seconds: float = 10.0,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        self._timeout = timeout_seconds

    def fetch_onchain(self, symbol: str) -> OnChainSnapshot:
        key = symbol.strip().upper()
        if not key:
            raise OnChainLookupError("Symbol is required.")
        params = urllib.parse.urlencode(
            {
                "assets": key.lower(),
                "metrics": ",".join(metric_id for metric_id, _label in _METRICS),
                "frequency": "1d",
                "page_size": "5",
            }
        )
        payload = self._get_json(f"/timeseries/asset-metrics?{params}", key)
        return snapshot_from_payload(key, payload)

    def _get_json(self, path: str, symbol: str) -> dict:
        request = urllib.request.Request(
            f"{self._base_url}{path}",
            headers={"Accept": "application/json", "User-Agent": "final-project-api"},
        )
        try:
            with urllib.request.urlopen(request, timeout=self._timeout) as response:
                body = response.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            raise OnChainLookupError(message_for_http(symbol, exc.code)) from exc
        except urllib.error.URLError as exc:
            raise OnChainLookupError("On-chain provider is unreachable.") from exc
        try:
            data = json.loads(body)
        except json.JSONDecodeError as exc:
            raise OnChainLookupError(
                "On-chain provider returned invalid JSON."
            ) from exc
        if not isinstance(data, dict):
            raise OnChainLookupError(
                "On-chain provider returned an unexpected payload."
            )
        return data


default_onchain_connector: OnChainConnector = CoinMetricsOnChainConnector()
