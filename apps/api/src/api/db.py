import os
import threading
from collections.abc import Iterator
from contextlib import contextmanager

import psycopg
from psycopg import sql
from psycopg.rows import dict_row

DEFAULT_DATABASE_URL = "postgresql://app:app@localhost:5432/app"

_OWNED_TABLES = (
    "asset",
    "paper_account",
    "paper_trade",
    "analysis_run",
    "backtest_run",
)


def database_url() -> str:
    return os.environ.get("DATABASE_URL", DEFAULT_DATABASE_URL)


_schema_ready = False
_schema_lock = threading.Lock()


@contextmanager
def connect() -> Iterator[psycopg.Connection]:
    global _schema_ready
    with psycopg.connect(database_url(), row_factory=dict_row) as conn:
        # Schema changes take exclusive locks. Running them on every request
        # deadlocks with a concurrent asset update, so apply them once.
        if not _schema_ready:
            with _schema_lock:
                if not _schema_ready:
                    ensure_schema(conn)
                    _schema_ready = True
        # Promotion follows the current environment, so it stays per connection.
        _promote_superuser(conn)
        conn.commit()
        yield conn


def ensure_schema(conn: psycopg.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS app_user (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            email text NOT NULL UNIQUE,
            password_hash text NOT NULL,
            created_at timestamptz NOT NULL DEFAULT now()
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS user_session (
            token_hash text PRIMARY KEY,
            user_id integer NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
            expires_at timestamptz NOT NULL,
            created_at timestamptz NOT NULL DEFAULT now()
        )
        """
    )
    for column, ddl in (
        ("username", "text"),
        ("language", "text NOT NULL DEFAULT 'en'"),
        ("is_superuser", "boolean NOT NULL DEFAULT false"),
        ("totp_secret", "text"),
        ("totp_pending_secret", "text"),
        ("totp_enabled", "boolean NOT NULL DEFAULT false"),
        ("llm_api_key", "text"),
    ):
        conn.execute(f"ALTER TABLE app_user ADD COLUMN IF NOT EXISTS {column} {ddl}")
    conn.execute(
        """
        CREATE UNIQUE INDEX IF NOT EXISTS app_user_username_lower
        ON app_user (lower(username))
        WHERE username IS NOT NULL
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS password_reset (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            user_id integer NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
            token_hash text NOT NULL,
            expires_at timestamptz NOT NULL,
            used_at timestamptz
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS login_challenge (
            token_hash text PRIMARY KEY,
            user_id integer NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
            expires_at timestamptz NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS totp_recovery_code (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            user_id integer NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
            code_hash text NOT NULL,
            used_at timestamptz
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS app_config (
            id integer PRIMARY KEY CHECK (id = 1),
            llm_base_url text,
            llm_model text,
            llm_api_key text,
            byok_enabled boolean NOT NULL DEFAULT true,
            price_enabled boolean NOT NULL DEFAULT true,
            news_enabled boolean NOT NULL DEFAULT true,
            sentiment_enabled boolean NOT NULL DEFAULT true,
            onchain_enabled boolean NOT NULL DEFAULT true,
            price_base_url text,
            news_base_url text,
            sentiment_base_url text,
            onchain_base_url text
        )
        """
    )
    conn.execute("INSERT INTO app_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING")
    _promote_superuser(conn)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS asset (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            user_id integer NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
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
            user_id integer PRIMARY KEY REFERENCES app_user (id) ON DELETE CASCADE,
            cash_usd double precision NOT NULL,
            updated_at timestamptz NOT NULL DEFAULT now()
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS paper_trade (
            id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            user_id integer NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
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
            user_id integer NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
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
            user_id integer NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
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
    for column, ddl in (
        ("context", "jsonb"),
        ("trader_action", "text"),
        ("trader_rationale", "text"),
        ("status", "text NOT NULL DEFAULT 'complete'"),
        ("error", "text"),
        ("updated_at", "timestamptz NOT NULL DEFAULT now()"),
    ):
        conn.execute(
            f"ALTER TABLE analysis_run ADD COLUMN IF NOT EXISTS {column} {ddl}"
        )
    conn.execute("ALTER TABLE paper_trade ADD COLUMN IF NOT EXISTS analysis_id integer")
    _ensure_paper_trade_analysis_fk(conn)
    _retarget_user_foreign_keys(conn)
    conn.commit()


def _ensure_paper_trade_analysis_fk(conn: psycopg.Connection) -> None:
    row = conn.execute(
        """
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'paper_trade_analysis_id_fkey'
        """
    ).fetchone()
    if row is not None:
        return
    conn.execute(
        """
        ALTER TABLE paper_trade
        ADD CONSTRAINT paper_trade_analysis_id_fkey
        FOREIGN KEY (analysis_id) REFERENCES analysis_run (id)
        ON DELETE SET NULL
        """
    )


def _drop_local_user_foreign_keys(conn: psycopg.Connection) -> bool:
    rows = conn.execute(
        """
        SELECT con.conname, rel.relname AS table_name
        FROM pg_constraint AS con
        JOIN pg_class AS rel ON rel.oid = con.conrelid
        JOIN pg_namespace AS nsp ON nsp.oid = rel.relnamespace
        JOIN pg_class AS frel ON frel.oid = con.confrelid
        WHERE con.contype = 'f'
          AND nsp.nspname = 'public'
          AND frel.relname = 'local_user'
        """
    ).fetchall()
    for row in rows:
        conn.execute(
            sql.SQL("ALTER TABLE {} DROP CONSTRAINT IF EXISTS {}").format(
                sql.Identifier(row["table_name"]),
                sql.Identifier(row["conname"]),
            )
        )
    return bool(rows)


def _has_app_user_foreign_key(conn: psycopg.Connection, table: str) -> bool:
    row = conn.execute(
        """
        SELECT 1
        FROM pg_constraint AS con
        JOIN pg_class AS rel ON rel.oid = con.conrelid
        JOIN pg_namespace AS nsp ON nsp.oid = rel.relnamespace
        JOIN pg_class AS frel ON frel.oid = con.confrelid
        WHERE con.contype = 'f'
          AND nsp.nspname = 'public'
          AND rel.relname = %s
          AND frel.relname = 'app_user'
        """,
        (table,),
    ).fetchone()
    return row is not None


def _delete_orphan_user_rows(conn: psycopg.Connection) -> None:
    # Rows from the old single local user have no password, so they are not
    # an account. Drop them before the foreign key can require app_user.
    for table in (
        "backtest_run",
        "paper_trade",
        "analysis_run",
        "asset",
        "paper_account",
    ):
        conn.execute(
            sql.SQL(
                "DELETE FROM {} WHERE user_id NOT IN (SELECT id FROM app_user)"
            ).format(sql.Identifier(table))
        )


def _retarget_user_foreign_keys(conn: psycopg.Connection) -> None:
    dropped_local = _drop_local_user_foreign_keys(conn)
    missing = [
        table for table in _OWNED_TABLES if not _has_app_user_foreign_key(conn, table)
    ]
    if dropped_local or missing:
        _delete_orphan_user_rows(conn)
    for table in missing:
        conn.execute(
            sql.SQL(
                "ALTER TABLE {} ADD CONSTRAINT {} "
                "FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE"
            ).format(
                sql.Identifier(table),
                sql.Identifier(f"{table}_user_id_fkey"),
            )
        )
    conn.execute("DROP TABLE IF EXISTS local_user")


def _promote_superuser(conn: psycopg.Connection) -> None:
    email = os.environ.get("SUPERUSER_EMAIL", "").strip().lower()
    if not email:
        return
    conn.execute(
        "UPDATE app_user SET is_superuser = true WHERE lower(email) = %s",
        (email,),
    )
