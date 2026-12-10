from datetime import datetime

import psycopg
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from api.auth import UserId, user_language
from api.connectors.news import (
    NewsConnector,
    NewsLookupError,
    default_news_connector,
)
from api.connectors.onchain import (
    OnChainConnector,
    OnChainLookupError,
    default_onchain_connector,
)
from api.connectors.price import (
    PriceConnector,
    PriceLookupError,
    default_price_connector,
)
from api.connectors.sentiment import (
    SentimentConnector,
    SentimentLookupError,
    default_sentiment_connector,
)
from api.db import connect
from api.gates import live_news, live_onchain, live_price, live_sentiment
from api.technical import TechnicalSnapshot, load_technical

router = APIRouter(tags=["context"])

_news_connector: NewsConnector = default_news_connector
_sentiment_connector: SentimentConnector = default_sentiment_connector
_onchain_connector: OnChainConnector = default_onchain_connector
_price_connector: PriceConnector = default_price_connector


def set_news_connector(connector: NewsConnector) -> None:
    global _news_connector
    _news_connector = connector


def set_sentiment_connector(connector: SentimentConnector) -> None:
    global _sentiment_connector
    _sentiment_connector = connector


def set_onchain_connector(connector: OnChainConnector) -> None:
    global _onchain_connector
    _onchain_connector = connector


def set_context_price_connector(connector: PriceConnector) -> None:
    global _price_connector
    _price_connector = connector


def news_connector() -> NewsConnector:
    return _news_connector


def sentiment_connector() -> SentimentConnector:
    return _sentiment_connector


class NewsItemOut(BaseModel):
    title: str
    url: str
    source: str | None
    published_at: datetime | None


class NewsSectionOut(BaseModel):
    items: list[NewsItemOut]
    error: str | None


class SentimentSectionOut(BaseModel):
    votes_up_percent: float | None
    votes_down_percent: float | None
    as_of: datetime | None
    error: str | None


class OnChainMetricOut(BaseModel):
    label: str
    value: float


class OnChainSectionOut(BaseModel):
    metrics: list[OnChainMetricOut]
    as_of: datetime | None
    error: str | None


class TechnicalSectionOut(BaseModel):
    return_7d_percent: float | None
    return_30d_percent: float | None
    distance_sma7_percent: float | None
    distance_sma30_percent: float | None
    error: str | None


class SelectedContextOut(BaseModel):
    symbol: str
    news: NewsSectionOut
    sentiment: SentimentSectionOut
    onchain: OnChainSectionOut
    technical: TechnicalSectionOut


def _technical_out(snapshot: TechnicalSnapshot) -> TechnicalSectionOut:
    return TechnicalSectionOut(
        return_7d_percent=snapshot.return_7d_percent,
        return_30d_percent=snapshot.return_30d_percent,
        distance_sma7_percent=snapshot.distance_sma7_percent,
        distance_sma30_percent=snapshot.distance_sma30_percent,
        error=snapshot.error,
    )


def _selected_symbol(user_id: int) -> str:
    try:
        with connect() as conn:
            row = conn.execute(
                """
                SELECT symbol
                FROM asset
                WHERE user_id = %s AND selected = true
                """,
                (user_id,),
            ).fetchone()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The watchlist store is unavailable.",
        ) from None
    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Select an asset on the watchlist first.",
        )
    return str(row["symbol"])


@router.get("/context/selected")
def selected_context(user_id: UserId) -> SelectedContextOut:
    symbol = _selected_symbol(user_id)

    news_items: list[NewsItemOut] = []
    news_error: str | None = None
    try:
        language = user_language(user_id)
        for item in live_news(_news_connector).fetch_news(symbol, language=language):
            news_items.append(
                NewsItemOut(
                    title=item.title,
                    url=item.url,
                    source=item.source,
                    published_at=item.published_at,
                )
            )
    except NewsLookupError as exc:
        news_error = str(exc)

    sentiment = SentimentSectionOut(
        votes_up_percent=None,
        votes_down_percent=None,
        as_of=None,
        error=None,
    )
    try:
        snapshot = live_sentiment(_sentiment_connector).fetch_sentiment(symbol)
        sentiment = SentimentSectionOut(
            votes_up_percent=snapshot.votes_up_percent,
            votes_down_percent=snapshot.votes_down_percent,
            as_of=snapshot.as_of,
            error=None,
        )
    except SentimentLookupError as exc:
        sentiment = SentimentSectionOut(
            votes_up_percent=None,
            votes_down_percent=None,
            as_of=None,
            error=str(exc),
        )

    onchain = OnChainSectionOut(metrics=[], as_of=None, error=None)
    try:
        snapshot = live_onchain(_onchain_connector).fetch_onchain(symbol)
        onchain = OnChainSectionOut(
            metrics=[
                OnChainMetricOut(label=metric.label, value=metric.value)
                for metric in snapshot.metrics
            ],
            as_of=snapshot.as_of,
            error=None,
        )
    except OnChainLookupError as exc:
        onchain = OnChainSectionOut(metrics=[], as_of=None, error=str(exc))

    spot: float | None = None
    try:
        spot = live_price(_price_connector).fetch_quote(symbol).price_usd
    except PriceLookupError:
        spot = None

    return SelectedContextOut(
        symbol=symbol.upper(),
        news=NewsSectionOut(items=news_items, error=news_error),
        sentiment=sentiment,
        onchain=onchain,
        technical=_technical_out(load_technical(symbol, spot)),
    )
