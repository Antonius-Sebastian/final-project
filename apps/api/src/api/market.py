from datetime import datetime

import psycopg
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from api.auth import UserId, user_language
from api.connectors.news import NewsItem, NewsLookupError
from api.connectors.price import (
    PriceConnector,
    PriceLookupError,
    default_price_connector,
)
from api.connectors.sentiment import SentimentLookupError
from api.context import news_connector, sentiment_connector
from api.db import connect
from api.gates import live_news, live_price, live_sentiment

router = APIRouter(tags=["market"])

_price_connector: PriceConnector = default_price_connector


def set_price_connector(connector: PriceConnector) -> None:
    global _price_connector
    _price_connector = connector


class MarketQuoteOut(BaseModel):
    symbol: str
    price_usd: float
    change_24h_percent: float | None
    as_of: datetime


@router.get("/market/selected")
def selected_market(user_id: UserId) -> MarketQuoteOut:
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
    symbol = str(row["symbol"])
    try:
        quote = live_price(_price_connector).fetch_quote(symbol)
    except PriceLookupError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from None
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The watchlist store is unavailable.",
        ) from None
    return MarketQuoteOut(
        symbol=quote.symbol,
        price_usd=quote.price_usd,
        change_24h_percent=quote.change_24h_percent,
        as_of=quote.as_of,
    )


class BoardHeadlineOut(BaseModel):
    title: str
    url: str
    source: str | None
    published_at: datetime | None


class BoardRowOut(BaseModel):
    symbol: str
    price_usd: float | None
    change_24h_percent: float | None
    as_of: datetime | None
    price_error: str | None
    votes_up_percent: float | None
    votes_down_percent: float | None
    sentiment_as_of: datetime | None
    sentiment_error: str | None
    headlines: list[BoardHeadlineOut]
    headlines_error: str | None


class BoardOut(BaseModel):
    rows: list[BoardRowOut]


def _headline(item: NewsItem) -> BoardHeadlineOut:
    return BoardHeadlineOut(
        title=item.title,
        url=item.url,
        source=item.source,
        published_at=item.published_at,
    )


@router.get("/market/board")
def watchlist_board(user_id: UserId) -> BoardOut:
    """Live price, sentiment, and headlines for every watchlist asset.

    This endpoint does not fetch history.
    """
    try:
        with connect() as conn:
            stored = conn.execute(
                """
                SELECT symbol
                FROM asset
                WHERE user_id = %s
                ORDER BY symbol
                """,
                (user_id,),
            ).fetchall()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The watchlist store is unavailable.",
        ) from None
    try:
        price = live_price(_price_connector)
        news = live_news(news_connector())
        sentiment = live_sentiment(sentiment_connector())
        language = user_language(user_id)
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The watchlist store is unavailable.",
        ) from None
    rows: list[BoardRowOut] = []
    for stored_row in stored:
        symbol = str(stored_row["symbol"]).upper()
        price_usd = None
        change = None
        as_of = None
        price_error = None
        try:
            quote = price.fetch_quote(symbol)
            price_usd = quote.price_usd
            change = quote.change_24h_percent
            as_of = quote.as_of
        except PriceLookupError as exc:
            price_error = str(exc)
        votes_up = None
        votes_down = None
        sentiment_as_of = None
        sentiment_error = None
        try:
            snapshot = sentiment.fetch_sentiment(symbol)
            votes_up = snapshot.votes_up_percent
            votes_down = snapshot.votes_down_percent
            sentiment_as_of = snapshot.as_of
        except SentimentLookupError as exc:
            sentiment_error = str(exc)
        headlines: list[BoardHeadlineOut] = []
        headlines_error = None
        try:
            headlines = [
                _headline(item)
                for item in news.fetch_news(symbol, limit=3, language=language)
            ]
        except NewsLookupError as exc:
            headlines_error = str(exc)
        rows.append(
            BoardRowOut(
                symbol=symbol,
                price_usd=price_usd,
                change_24h_percent=change,
                as_of=as_of,
                price_error=price_error,
                votes_up_percent=votes_up,
                votes_down_percent=votes_down,
                sentiment_as_of=sentiment_as_of,
                sentiment_error=sentiment_error,
                headlines=headlines,
                headlines_error=headlines_error,
            )
        )
    return BoardOut(rows=rows)
