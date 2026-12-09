import os
from datetime import UTC, datetime

import psycopg
from fastapi.testclient import TestClient
from psycopg.types.json import Jsonb

from api.db import connect
from api.debate import DISCLAIMER
from api.main import app
from tests.accounts import TEST_EMAIL, TEST_PASSWORD, wipe

client = TestClient(app)

_METRICS = {
    "ending_equity_usd": 10000.0,
    "return_percent": 0.0,
    "win_rate_percent": None,
    "max_drawdown_percent": 0.0,
    "sharpe_ratio": None,
    "trade_count": 0,
}


def setup_function() -> None:
    os.environ["SESSION_COOKIE_SECURE"] = "false"
    os.environ.pop("SUPERUSER_EMAIL", None)
    os.environ["PASSWORD_RESET_REVEAL"] = "true"
    with connect() as conn:
        wipe(conn)
        conn.commit()
    client.cookies.clear()


def test_register_login_logout_and_session() -> None:
    registered = client.post(
        "/auth/register",
        json={"email": " Ada@Example.com ", "password": TEST_PASSWORD},
    )
    assert registered.status_code == 201
    body = registered.json()
    assert body["email"] == "ada@example.com"
    assert body["username"] is None
    assert body["language"] == "en"
    assert body["is_superuser"] is False
    assert body["totp_enabled"] is False
    assert body["byok_last4"] is None
    assert body["byok_allowed"] is True
    assert "password" not in body
    cookie = registered.headers["set-cookie"].lower()
    assert "session=" in cookie
    assert "httponly" in cookie
    assert "samesite=lax" in cookie
    assert "path=/" in cookie
    assert "secure" not in cookie

    session = client.get("/auth/session")
    assert session.status_code == 200
    assert session.json()["email"] == "ada@example.com"

    with connect() as conn:
        row = conn.execute(
            "SELECT password_hash FROM app_user WHERE email = %s",
            ("ada@example.com",),
        ).fetchone()
    assert row is not None
    assert str(row["password_hash"]).startswith("scrypt$")
    assert TEST_PASSWORD not in str(row["password_hash"])

    logged_out = client.post("/auth/logout")
    assert logged_out.status_code == 204
    assert client.get("/auth/session").status_code == 401
    assert client.post("/auth/logout").status_code == 204

    fresh = TestClient(app)
    logged_in = fresh.post(
        "/auth/login",
        json={"email": "ADA@example.com", "password": TEST_PASSWORD},
    )
    assert logged_in.status_code == 200
    assert logged_in.json()["email"] == "ada@example.com"
    assert fresh.get("/auth/session").status_code == 200
    account = fresh.get("/paper-trades")
    assert account.status_code == 200
    assert account.json()["cash_usd"] == 10000.0
    assert account.json()["trades"] == []


def test_duplicate_email_and_invalid_credentials() -> None:
    assert (
        client.post(
            "/auth/register",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD},
        ).status_code
        == 201
    )
    again = client.post(
        "/auth/register",
        json={"email": TEST_EMAIL, "password": "another-password"},
    )
    assert again.status_code == 409
    assert TEST_PASSWORD not in again.text

    short = client.post(
        "/auth/register",
        json={"email": "new@example.com", "password": "short"},
    )
    assert short.status_code == 400

    blank = client.post(
        "/auth/register",
        json={"email": "not-an-email", "password": TEST_PASSWORD},
    )
    assert blank.status_code == 400

    anonymous = TestClient(app)
    wrong = anonymous.post(
        "/auth/login",
        json={"email": TEST_EMAIL, "password": "wrong-password"},
    )
    missing = anonymous.post(
        "/auth/login",
        json={"email": "missing@example.com", "password": TEST_PASSWORD},
    )
    assert wrong.status_code == 401
    assert missing.status_code == 401
    assert wrong.json()["detail"] == missing.json()["detail"]
    assert anonymous.get("/auth/session").status_code == 401


def test_expired_session_is_rejected() -> None:
    assert (
        client.post(
            "/auth/register",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD},
        ).status_code
        == 201
    )
    with connect() as conn:
        conn.execute("UPDATE user_session SET expires_at = now() - interval '1 minute'")
        conn.commit()
    assert client.get("/auth/session").status_code == 401
    assert client.get("/watchlist").status_code == 401


def test_user_data_requires_a_session_and_stays_private() -> None:
    anonymous = TestClient(app)
    for path in (
        "/watchlist",
        "/journal",
        "/paper-trades",
        "/analysis/selected",
        "/market/selected",
        "/context/selected",
        "/backtests/selected",
        "/auth/session",
    ):
        assert anonymous.get(path).status_code == 401

    first = TestClient(app)
    second = TestClient(app)
    first_id = _register(first, "first@example.com")
    second_id = _register(second, "second@example.com")
    assert first_id != second_id

    added = first.post("/watchlist", json={"symbol": "BTC"})
    assert added.status_code == 201
    asset_id = added.json()["id"]
    assert first.post(f"/watchlist/{asset_id}/select").status_code == 200
    assert second.get("/watchlist").json()["assets"] == []
    assert second.post(f"/watchlist/{asset_id}/select").status_code == 404

    when = datetime(2026, 6, 1, tzinfo=UTC)
    with connect() as conn:
        conn.execute(
            """
            INSERT INTO paper_trade (
                user_id, symbol, action, entry_price_usd, position_size_percent,
                quantity, notional_usd, recommendation_rationale, status,
                disclaimer, created_at
            )
            VALUES (%s, 'BTC', 'buy', 100, 10, 1, 100, 'Because.', 'open', %s, %s)
            """,
            (first_id, DISCLAIMER, when),
        )
        conn.execute(
            "UPDATE paper_account SET cash_usd = %s WHERE user_id = %s",
            (9000.0, first_id),
        )
        conn.execute(
            """
            INSERT INTO analysis_run (
                user_id, symbol, rounds, transcript, action, rationale,
                bullish_points, bearish_points, risk_notes, disclaimer
            )
            VALUES (
                %s, 'BTC', 1, %s, 'buy', 'Because.',
                %s, %s, 'Notes.', %s
            )
            """,
            (
                first_id,
                Jsonb([]),
                Jsonb(["Demand"]),
                Jsonb(["Risk"]),
                DISCLAIMER,
            ),
        )
        conn.execute(
            """
            INSERT INTO backtest_run (
                user_id, symbol, days, period_start, period_end,
                decisions_in_period, strategy, buy_and_hold, disclaimer
            )
            VALUES (%s, 'BTC', 30, %s, %s, 0, %s, %s, %s)
            """,
            (
                first_id,
                when,
                when,
                Jsonb(_METRICS),
                Jsonb(_METRICS),
                DISCLAIMER,
            ),
        )
        conn.commit()

    second.post("/watchlist", json={"symbol": "BTC"})
    second_asset = second.get("/watchlist").json()["assets"][0]
    assert second.post(f"/watchlist/{second_asset['id']}/select").status_code == 200

    first_journal = first.get("/journal").json()
    second_journal = second.get("/journal").json()
    assert len(first_journal["analyses"]) == 1
    assert first_journal["cash_usd"] == 9000.0
    assert len(first_journal["paper_trades"]) == 1
    assert second_journal["analyses"] == []
    assert second_journal["paper_trades"] == []
    assert second_journal["cash_usd"] == 10000.0

    assert first.get("/backtests/selected").status_code == 200
    assert second.get("/backtests/selected").status_code == 404
    assert second.get("/paper-trades").json()["trades"] == []


def test_change_password_keeps_the_session() -> None:
    registered = client.post(
        "/auth/register",
        json={"email": TEST_EMAIL, "password": TEST_PASSWORD},
    )
    assert registered.status_code == 201
    changed = client.post(
        "/auth/password",
        json={
            "current_password": TEST_PASSWORD,
            "new_password": "another-secret",
        },
    )
    assert changed.status_code == 204
    assert changed.content == b""
    assert client.get("/auth/session").status_code == 200

    fresh = TestClient(app)
    old = fresh.post(
        "/auth/login",
        json={"email": TEST_EMAIL, "password": TEST_PASSWORD},
    )
    assert old.status_code == 401
    logged_in = fresh.post(
        "/auth/login",
        json={"email": TEST_EMAIL, "password": "another-secret"},
    )
    assert logged_in.status_code == 200
    assert logged_in.json()["email"] == TEST_EMAIL
    assert "password" not in logged_in.text


def test_change_password_rejects_wrong_current_short_and_anonymous() -> None:
    anonymous = TestClient(app)
    denied = anonymous.post(
        "/auth/password",
        json={"current_password": TEST_PASSWORD, "new_password": "another-secret"},
    )
    assert denied.status_code == 401

    assert (
        client.post(
            "/auth/register",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD},
        ).status_code
        == 201
    )
    wrong = client.post(
        "/auth/password",
        json={"current_password": "wrong-password", "new_password": "another-secret"},
    )
    assert wrong.status_code == 401
    assert wrong.json()["detail"] == "Current password is incorrect."
    short = client.post(
        "/auth/password",
        json={"current_password": TEST_PASSWORD, "new_password": "short"},
    )
    assert short.status_code == 400
    same = client.post(
        "/auth/password",
        json={"current_password": TEST_PASSWORD, "new_password": TEST_PASSWORD},
    )
    assert same.status_code == 400

    fresh = TestClient(app)
    assert (
        fresh.post(
            "/auth/login",
            json={"email": TEST_EMAIL, "password": TEST_PASSWORD},
        ).status_code
        == 200
    )


def test_account_store_unavailable(monkeypatch) -> None:
    def fail() -> None:
        raise psycopg.OperationalError("down")

    monkeypatch.setattr("api.auth.connect", fail)
    response = client.post(
        "/auth/register",
        json={"email": TEST_EMAIL, "password": TEST_PASSWORD},
    )
    assert response.status_code == 503


def _register(api: TestClient, email: str) -> int:
    response = api.post(
        "/auth/register",
        json={"email": email, "password": TEST_PASSWORD},
    )
    assert response.status_code == 201, response.text
    return int(response.json()["id"])
