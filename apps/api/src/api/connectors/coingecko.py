"""Shared CoinGecko search selection."""

from __future__ import annotations


def select_coin_id(coins: object, symbol: str) -> str | None:
    """Pick one CoinGecko id for an exact ticker match.

    The lowest market-cap rank wins. An unranked hit loses to a ranked hit.
    When every match is unranked, the first exact match is kept.
    """
    if not isinstance(coins, list):
        return None
    key = symbol.upper()
    ranked: list[tuple[float, str]] = []
    first_unranked: str | None = None
    for coin in coins:
        if not isinstance(coin, dict):
            continue
        if str(coin.get("symbol", "")).upper() != key or not coin.get("id"):
            continue
        coin_id = str(coin["id"])
        rank = coin.get("market_cap_rank")
        if isinstance(rank, (int, float)) and not isinstance(rank, bool):
            ranked.append((float(rank), coin_id))
        elif first_unranked is None:
            first_unranked = coin_id
    if ranked:
        ranked.sort(key=lambda item: item[0])
        return ranked[0][1]
    return first_unranked
