"""Shared account setup for API tests."""

from __future__ import annotations

import os

from fastapi.testclient import TestClient

from api.db import connect

TEST_EMAIL = "ada@example.com"
TEST_PASSWORD = "correct-horse"

_TABLES = (
    "user_session",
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
