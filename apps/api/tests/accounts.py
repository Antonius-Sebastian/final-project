"""Shared account setup for API tests."""

from __future__ import annotations

import os

from fastapi.testclient import TestClient

from api.db import connect

TEST_EMAIL = "ada@example.com"
TEST_PASSWORD = "correct-horse"

_TABLES = (
    "user_session",
    "password_reset",
    "login_challenge",
    "totp_recovery_code",
    "backtest_run",
    "paper_trade",
    "analysis_run",
    "asset",
    "paper_account",
    "app_user",
)


def wipe(conn) -> None:
    for table in _TABLES:
        conn.execute(f"DELETE FROM {table}")
    conn.execute(
        """
        UPDATE app_config SET
            llm_base_url = NULL,
            llm_model = NULL,
            llm_api_key = NULL,
            byok_enabled = true,
            price_enabled = true,
            news_enabled = true,
            sentiment_enabled = true,
            onchain_enabled = true,
            price_base_url = NULL,
            news_base_url = NULL,
            sentiment_base_url = NULL,
            onchain_base_url = NULL
        WHERE id = 1
        """
    )
    from api.security import reset_rate_limit

    reset_rate_limit()


def sign_in(
    client: TestClient,
    email: str = TEST_EMAIL,
    password: str = TEST_PASSWORD,
) -> int:
    response = client.post(
        "/auth/register",
        json={"email": email, "password": password},
    )
    assert response.status_code == 201, response.text
    return int(response.json()["id"])


def prepare_signed_in(client: TestClient) -> int:
    os.environ["SESSION_COOKIE_SECURE"] = "false"
    os.environ.pop("SUPERUSER_EMAIL", None)
    with connect() as conn:
        wipe(conn)
        conn.commit()
    client.cookies.clear()
    return sign_in(client)


def signed_in_user_id(email: str = TEST_EMAIL) -> int:
    with connect() as conn:
        row = conn.execute(
            "SELECT id FROM app_user WHERE email = %s",
            (email,),
        ).fetchone()
    assert row is not None
    return int(row["id"])
