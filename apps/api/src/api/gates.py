"""Apply super-user connector and LLM settings to the live clients.

Injected test doubles are left alone. A turned-off connector fails that call
with a clear error and does not reach the network.
"""

from __future__ import annotations

import psycopg

from api.app_config import AppConfig, load_app_config
from api.connectors.news import GoogleNewsRssConnector, NewsConnector, NewsLookupError
from api.connectors.onchain import (
    CoinMetricsOnChainConnector,
    OnChainConnector,
    OnChainLookupError,
)
from api.connectors.price import (
    CoinGeckoPriceConnector,
    DailyClose,
    PriceConnector,
    PriceLookupError,
    PriceQuote,
)
from api.connectors.sentiment import (
    CoinGeckoSentimentConnector,
    SentimentConnector,
    SentimentLookupError,
)
from api.db import connect
from api.llm import OpenAiCompatibleLlm, llm_api_key, llm_base_url, llm_model

PRICE_OFF = "The price connector is turned off."
NEWS_OFF = "The news connector is turned off."
SENTIMENT_OFF = "The sentiment connector is turned off."
ONCHAIN_OFF = "The on-chain connector is turned off."


class _OffPrice:
    def __init__(self, message: str) -> None:
        self._message = message

    def fetch_quote(self, symbol: str) -> PriceQuote:
        raise PriceLookupError(self._message)

    def fetch_daily_closes(self, symbol: str, *, days: int) -> list[DailyClose]:
        raise PriceLookupError(self._message)


class _OffNews:
    def __init__(self, message: str) -> None:
        self._message = message

    def fetch_news(self, symbol: str, *, limit: int = 5, language: str = "en") -> list:
        raise NewsLookupError(self._message)


class _OffSentiment:
    def __init__(self, message: str) -> None:
        self._message = message

    def fetch_sentiment(self, symbol: str):
        raise SentimentLookupError(self._message)


class _OffOnChain:
    def __init__(self, message: str) -> None:
        self._message = message

    def fetch_onchain(self, symbol: str):
        raise OnChainLookupError(self._message)


def _config() -> AppConfig:
    return load_app_config()


def live_price(connector: PriceConnector) -> PriceConnector:
    if not isinstance(connector, CoinGeckoPriceConnector):
        return connector
    cfg = _config()
    if not cfg.price_enabled:
        return _OffPrice(PRICE_OFF)
    if cfg.price_base_url:
        return CoinGeckoPriceConnector(base_url=cfg.price_base_url)
    return connector


def live_news(connector: NewsConnector) -> NewsConnector:
    if not isinstance(connector, GoogleNewsRssConnector):
        return connector
    cfg = _config()
    if not cfg.news_enabled:
        return _OffNews(NEWS_OFF)
    if cfg.news_base_url:
        return GoogleNewsRssConnector(base_url=cfg.news_base_url)
    return connector


def live_sentiment(connector: SentimentConnector) -> SentimentConnector:
    if not isinstance(connector, CoinGeckoSentimentConnector):
        return connector
    cfg = _config()
    if not cfg.sentiment_enabled:
        return _OffSentiment(SENTIMENT_OFF)
    if cfg.sentiment_base_url:
        return CoinGeckoSentimentConnector(base_url=cfg.sentiment_base_url)
    return connector


def live_onchain(connector: OnChainConnector) -> OnChainConnector:
    if not isinstance(connector, CoinMetricsOnChainConnector):
        return connector
    cfg = _config()
    if not cfg.onchain_enabled:
        return _OffOnChain(ONCHAIN_OFF)
    if cfg.onchain_base_url:
        return CoinMetricsOnChainConnector(base_url=cfg.onchain_base_url)
    return connector


def llm_for_user(user_id: int) -> OpenAiCompatibleLlm:
    """User key, then the super-user key, then the process environment."""
    cfg = _config()
    user_key: str | None = None
    if cfg.byok_enabled:
        with connect() as conn:
            row = conn.execute(
                "SELECT llm_api_key FROM app_user WHERE id = %s",
                (user_id,),
            ).fetchone()
        if row is not None and isinstance(row["llm_api_key"], str):
            user_key = row["llm_api_key"].strip() or None
    key = user_key or cfg.llm_api_key or llm_api_key()
    base = cfg.llm_base_url or llm_base_url()
    model = cfg.llm_model or llm_model()
    return OpenAiCompatibleLlm(base_url=base, model=model, api_key=key)


def user_llm_key(user_id: int) -> str | None:
    try:
        with connect() as conn:
            row = conn.execute(
                "SELECT llm_api_key FROM app_user WHERE id = %s",
                (user_id,),
            ).fetchone()
    except psycopg.OperationalError:
        raise
    if row is None or not isinstance(row["llm_api_key"], str):
        return None
    return row["llm_api_key"].strip() or None
