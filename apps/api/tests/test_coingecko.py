from api.connectors.coingecko import select_coin_id


def test_lowest_market_cap_rank_wins() -> None:
    coins = [
        {"id": "tiny", "symbol": "btc", "market_cap_rank": 400},
        {"id": "bitcoin", "symbol": "btc", "market_cap_rank": 1},
    ]
    assert select_coin_id(coins, "BTC") == "bitcoin"


def test_unranked_hit_loses_to_a_ranked_hit() -> None:
    coins = [
        {"id": "first", "symbol": "btc", "market_cap_rank": None},
        {"id": "ranked", "symbol": "btc", "market_cap_rank": 12},
    ]
    assert select_coin_id(coins, "BTC") == "ranked"


def test_first_exact_match_when_none_are_ranked() -> None:
    coins = [
        {"id": "other", "symbol": "eth", "market_cap_rank": 2},
        {"id": "first", "symbol": "btc"},
        {"id": "second", "symbol": "btc", "market_cap_rank": None},
    ]
    assert select_coin_id(coins, "BTC") == "first"
