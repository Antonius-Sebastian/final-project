"""Server-side connector, LLM, and bring-your-own-key settings.

Values live in Postgres for this local app. This is not a secret manager.
API keys are written and read only on the server and are not returned in full.
"""

from __future__ import annotations

from dataclasses import dataclass

import psycopg

from api.db import connect


@dataclass(frozen=True)
class AppConfig:
    llm_base_url: str | None
    llm_model: str | None
    llm_api_key: str | None
    byok_enabled: bool
    price_enabled: bool
    news_enabled: bool
    sentiment_enabled: bool
    onchain_enabled: bool
    price_base_url: str | None
    news_base_url: str | None
    sentiment_base_url: str | None
    onchain_base_url: str | None


def _blank(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    text = value.strip()
    return text or None


def _from_row(row: dict) -> AppConfig:
    return AppConfig(
        llm_base_url=_blank(row.get("llm_base_url")),
        llm_model=_blank(row.get("llm_model")),
        llm_api_key=_blank(row.get("llm_api_key")),
        byok_enabled=bool(row.get("byok_enabled", True)),
        price_enabled=bool(row.get("price_enabled", True)),
        news_enabled=bool(row.get("news_enabled", True)),
        sentiment_enabled=bool(row.get("sentiment_enabled", True)),
        onchain_enabled=bool(row.get("onchain_enabled", True)),
        price_base_url=_blank(row.get("price_base_url")),
        news_base_url=_blank(row.get("news_base_url")),
        sentiment_base_url=_blank(row.get("sentiment_base_url")),
        onchain_base_url=_blank(row.get("onchain_base_url")),
    )


def load_app_config() -> AppConfig:
    with connect() as conn:
        row = conn.execute("SELECT * FROM app_config WHERE id = 1").fetchone()
    if row is None:
        raise psycopg.OperationalError("app_config is missing")
    return _from_row(row)


_COLUMNS = frozenset(
    {
        "llm_base_url",
        "llm_model",
        "llm_api_key",
        "byok_enabled",
        "price_enabled",
        "news_enabled",
        "sentiment_enabled",
        "onchain_enabled",
        "price_base_url",
        "news_base_url",
        "sentiment_base_url",
        "onchain_base_url",
    }
)


def update_app_config(changes: dict[str, object]) -> AppConfig:
    sets: list[str] = []
    values: list[object] = []
    for key, value in changes.items():
        if key not in _COLUMNS:
            continue
        sets.append(f"{key} = %s")
        values.append(value)
    if sets:
        with connect() as conn:
            conn.execute(
                f"UPDATE app_config SET {', '.join(sets)} WHERE id = 1",
                values,
            )
            conn.commit()
    return load_app_config()


def last4(secret: str | None) -> str | None:
    if not secret:
        return None
    return secret[-4:]
