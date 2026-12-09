import os
from collections.abc import Iterator
from contextlib import contextmanager

import psycopg
from psycopg.rows import dict_row

LOCAL_USER_ID = 1
DEFAULT_DATABASE_URL = "postgresql://app:app@localhost:5432/app"


def database_url() -> str:
    return os.environ.get("DATABASE_URL", DEFAULT_DATABASE_URL)


@contextmanager
def connect() -> Iterator[psycopg.Connection]:
    with psycopg.connect(database_url(), row_factory=dict_row) as conn:
        ensure_schema(conn)
        yield conn


def ensure_schema(conn: psycopg.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS local_user (
            id integer PRIMARY KEY,
            label text NOT NULL
        )
        """
    )
    conn.execute(
        """
        INSERT INTO local_user (id, label)
        VALUES (%s, 'local')
        ON CONFLICT (id) DO NOTHING
        """,
        (LOCAL_USER_ID,),
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS asset (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            user_id integer NOT NULL REFERENCES local_user (id),
            symbol text NOT NULL,
            selected boolean NOT NULL DEFAULT false,
            UNIQUE (user_id, symbol)
        )
        """
    )
    conn.execute(
        """
        CREATE UNIQUE INDEX IF NOT EXISTS asset_one_selected
        ON asset (user_id)
        WHERE selected
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS paper_account (
            user_id integer PRIMARY KEY REFERENCES local_user (id),
            cash_usd double precision NOT NULL,
            updated_at timestamptz NOT NULL DEFAULT now()
        )
        """
    )
    conn.execute(
        """
        INSERT INTO paper_account (user_id, cash_usd)
        VALUES (%s, %s)
        ON CONFLICT (user_id) DO NOTHING
        """,
        (LOCAL_USER_ID, 10_000.0),
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS paper_trade (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            user_id integer NOT NULL REFERENCES local_user (id),
            symbol text NOT NULL,
            action text NOT NULL,
            entry_price_usd double precision NOT NULL,
            position_size_percent double precision NOT NULL,
            quantity double precision NOT NULL,
            notional_usd double precision NOT NULL,
            stop_loss_percent double precision,
            take_profit_percent double precision,
            recommendation_rationale text NOT NULL,
            status text NOT NULL,
            disclaimer text NOT NULL,
            created_at timestamptz NOT NULL DEFAULT now()
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS analysis_run (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            user_id integer NOT NULL REFERENCES local_user (id),
            symbol text NOT NULL,
            rounds integer NOT NULL,
            transcript jsonb NOT NULL,
            action text NOT NULL,
            rationale text NOT NULL,
            bullish_points jsonb NOT NULL,
            bearish_points jsonb NOT NULL,
            position_size_percent double precision,
            stop_loss_percent double precision,
            take_profit_percent double precision,
            risk_to_reward double precision,
            risk_notes text NOT NULL,
            disclaimer text NOT NULL,
            created_at timestamptz NOT NULL DEFAULT now()
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS backtest_run (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            user_id integer NOT NULL REFERENCES local_user (id),
            symbol text NOT NULL,
            days integer NOT NULL,
            period_start timestamptz NOT NULL,
            period_end timestamptz NOT NULL,
            decisions_in_period integer NOT NULL,
            strategy jsonb NOT NULL,
            buy_and_hold jsonb NOT NULL,
            disclaimer text NOT NULL,
            created_at timestamptz NOT NULL DEFAULT now()
        )
        """
    )
    conn.commit()
