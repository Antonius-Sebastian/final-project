from datetime import datetime

import psycopg
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from api.connectors.price import (
    PriceConnector,
    PriceLookupError,
    default_price_connector,
)
from api.db import LOCAL_USER_ID, connect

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
def selected_market() -> MarketQuoteOut:
    try:
        with connect() as conn:
            row = conn.execute(
                """
                SELECT symbol
                FROM asset
                WHERE user_id = %s AND selected = true
                """,
                (LOCAL_USER_ID,),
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
        quote = _price_connector.fetch_quote(symbol)
    except PriceLookupError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from None
    return MarketQuoteOut(
        symbol=quote.symbol,
        price_usd=quote.price_usd,
        change_24h_percent=quote.change_24h_percent,
        as_of=quote.as_of,
    )
