import re

import psycopg
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from api.auth import UserId
from api.db import connect

router = APIRouter(tags=["watchlist"])

_SYMBOL = re.compile(r"^[A-Z0-9]{1,20}$")


class AssetOut(BaseModel):
    id: int
    symbol: str
    selected: bool


class WatchlistOut(BaseModel):
    assets: list[AssetOut]


class AddAsset(BaseModel):
    symbol: str


def _normalize(symbol: str) -> str:
    cleaned = symbol.strip().upper()
    if _SYMBOL.fullmatch(cleaned) is None:
        raise HTTPException(
            status_code=400,
            detail="Enter a symbol using letters and digits, up to 20 characters.",
        )
    return cleaned


@router.get("/watchlist")
def list_watchlist(user_id: UserId) -> WatchlistOut:
    try:
        with connect() as conn:
            rows = conn.execute(
                """
                SELECT id, symbol, selected
                FROM asset
                WHERE user_id = %s
                ORDER BY id
                """,
                (user_id,),
            ).fetchall()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The watchlist store is unavailable.",
        ) from None
    return WatchlistOut(assets=[AssetOut(**row) for row in rows])


@router.post("/watchlist", status_code=201)
def add_asset(body: AddAsset, user_id: UserId) -> AssetOut:
    symbol = _normalize(body.symbol)
    try:
        with connect() as conn:
            row = conn.execute(
                """
                INSERT INTO asset (user_id, symbol)
                VALUES (%s, %s)
                RETURNING id, symbol, selected
                """,
                (user_id, symbol),
            ).fetchone()
            conn.commit()
    except psycopg.errors.UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="That asset is already on the watchlist.",
        ) from None
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The watchlist store is unavailable.",
        ) from None
    if row is None:
        raise HTTPException(status_code=500, detail="The asset was not saved.")
    return AssetOut(**row)


@router.post("/watchlist/{asset_id}/select")
def select_asset(asset_id: int, user_id: UserId) -> AssetOut:
    try:
        with connect() as conn:
            conn.execute(
                "UPDATE asset SET selected = false WHERE user_id = %s", (user_id,)
            )
            row = conn.execute(
                """
                UPDATE asset
                SET selected = true
                WHERE id = %s AND user_id = %s
                RETURNING id, symbol, selected
                """,
                (asset_id, user_id),
            ).fetchone()
            if row is None:
                conn.rollback()
                raise HTTPException(
                    status_code=404, detail="That asset is not on the watchlist."
                )
            conn.commit()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The watchlist store is unavailable.",
        ) from None
    return AssetOut(**row)


@router.delete("/watchlist/{asset_id}", status_code=204)
def remove_asset(asset_id: int, user_id: UserId) -> None:
    try:
        with connect() as conn:
            row = conn.execute(
                """
                DELETE FROM asset
                WHERE id = %s AND user_id = %s
                RETURNING id
                """,
                (asset_id, user_id),
            ).fetchone()
            if row is None:
                conn.rollback()
                raise HTTPException(
                    status_code=404, detail="That asset is not on the watchlist."
                )
            conn.commit()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The watchlist store is unavailable.",
        ) from None
