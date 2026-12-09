import os

from fastapi.testclient import TestClient

from api.analysis import set_llm_client
from api.app_config import load_app_config
from api.connectors.price import default_price_connector
from api.db import connect
from api.gates import llm_for_user
from api.llm import default_llm_client
from api.main import app
from api.market import set_price_connector
from api.security import set_rate_limit, totp_code
from tests.accounts import TEST_EMAIL, TEST_PASSWORD, prepare_signed_in

client = TestClient(app)


def setup_function() -> None:
    os.environ["PASSWORD_RESET_REVEAL"] = "true"
    prepare_signed_in(client)
    set_price_connector(default_price_connector)
    set_llm_client(default_llm_client)


def teardown_function() -> None:
    os.environ.pop("SUPERUSER_EMAIL", None)
    os.environ.pop("LLM_API_KEY", None)
    os.environ["PASSWORD_RESET_REVEAL"] = "true"
    set_price_connector(default_price_connector)
    set_llm_client(default_llm_client)


def test_password_requires_a_letter_and_a_non_letter() -> None:
    letters = client.post(
        "/auth/register",
        json={"email": "new@example.com", "password": "longpassword"},
    )
    assert letters.status_code == 400
    hyphen = client.post(
        "/auth/register",
        json={"email": "new@example.com", "password": "correct-horse"},
    )
    assert hyphen.status_code == 201


def test_username_and_language_persist_for_the_user() -> None:
    saved = client.patch(
        "/auth/profile",
        json={"username": "Ada_Room", "language": "id"},
    )
    assert saved.status_code == 200
    body = saved.json()
    assert body["username"] == "Ada_Room"
    assert body["language"] == "id"
    assert "llm_api_key" not in body

    session = client.get("/auth/session")
    assert session.json()["username"] == "Ada_Room"
    assert session.json()["language"] == "id"

    rejected = client.patch("/auth/profile", json={"language": "fr"})
    assert rejected.status_code == 400

    other = TestClient(app)
    taken = other.post(
        "/auth/register",
        json={
            "email": "other@example.com",
            "password": TEST_PASSWORD,
            "username": "ada_room",
        },
    )
    assert taken.status_code == 409


def test_language_saved_at_registration() -> None:
    fresh = TestClient(app)
    created = fresh.post(
        "/auth/register",
        json={
            "email": "malay@example.com",
            "password": TEST_PASSWORD,
            "language": "ms",
            "username": "malay_user",
        },
    )
    assert created.status_code == 201
    assert created.json()["language"] == "ms"
    assert created.json()["username"] == "malay_user"
    assert fresh.get("/auth/session").json()["language"] == "ms"


def test_forgot_and_reset_password_replaces_the_session() -> None:
    issued = client.post("/auth/forgot-password", json={"email": TEST_EMAIL})
    assert issued.status_code == 200
    body = issued.json()
    assert body["accepted"] is True
    code = body["reset_code"]
    assert isinstance(code, str) and code
    assert TEST_PASSWORD not in issued.text

    missing = client.post(
        "/auth/forgot-password",
        json={"email": "missing@example.com"},
    )
    assert missing.json()["accepted"] is True
    assert missing.json()["reset_code"] is None

    reset = client.post(
        "/auth/reset-password",
        json={
            "email": TEST_EMAIL,
            "reset_code": code,
            "new_password": "reset-secret-1",
        },
    )
    assert reset.status_code == 204
    assert client.get("/auth/session").status_code == 401

    reused = client.post(
        "/auth/reset-password",
        json={
            "email": TEST_EMAIL,
            "reset_code": code,
            "new_password": "reset-secret-2",
        },
    )
    assert reused.status_code == 401

    fresh = TestClient(app)
    old = fresh.post(
        "/auth/login",
        json={"email": TEST_EMAIL, "password": TEST_PASSWORD},
    )
    assert old.status_code == 401
    logged_in = fresh.post(
        "/auth/login",
        json={"email": TEST_EMAIL, "password": "reset-secret-1"},
    )
    assert logged_in.status_code == 200


def test_reset_code_stays_hidden_when_reveal_is_off() -> None:
    os.environ["PASSWORD_RESET_REVEAL"] = "false"
    issued = client.post("/auth/forgot-password", json={"email": TEST_EMAIL})
    assert issued.json()["reset_code"] is None
    with connect() as conn:
        row = conn.execute(
            "SELECT count(*) AS n FROM password_reset WHERE used_at IS NULL"
        ).fetchone()
    assert row is not None
    assert int(row["n"]) == 1


def test_login_rate_limit() -> None:
    set_rate_limit(limit=2, window_seconds=60)
    for _ in range(2):
        response = client.post(
            "/auth/login",
            json={"email": TEST_EMAIL, "password": "wrong-password"},
        )
        assert response.status_code == 401
    blocked = client.post(
        "/auth/login",
        json={"email": TEST_EMAIL, "password": "wrong-password"},
    )
    assert blocked.status_code == 429


def test_totp_setup_confirm_and_login() -> None:
    setup = client.post("/auth/totp/setup")
    assert setup.status_code == 200
    secret = setup.json()["secret"]
    assert secret
    assert "otpauth://totp/" in setup.json()["otpauth_url"]
    code = totp_code(secret, now=1_700_000_000)
    # Confirm uses the clock. Pin the verifier clock through the code's window
    # by computing a current code instead of a historical one.
    code = totp_code(secret)
    confirmed = client.post("/auth/totp/confirm", json={"code": code})
    assert confirmed.status_code == 200
    recovery = confirmed.json()["recovery_codes"]
    assert len(recovery) == 8
    assert client.get("/auth/session").json()["totp_enabled"] is True

    client.post("/auth/logout")
    challenged = client.post(
        "/auth/login",
        json={"email": TEST_EMAIL, "password": TEST_PASSWORD},
    )
    assert challenged.status_code == 200
    assert challenged.json()["totp_required"] is True
    assert "session=" not in challenged.headers.get("set-cookie", "").lower()
    challenge = challenged.json()["challenge"]

    bad = client.post(
        "/auth/login/totp",
        json={"challenge": challenge, "code": "000000"},
    )
    assert bad.status_code == 401

    completed = client.post(
        "/auth/login/totp",
        json={"challenge": challenge, "code": totp_code(secret)},
    )
    assert completed.status_code == 200
    assert completed.json()["email"] == TEST_EMAIL

    client.post("/auth/logout")
    again = client.post(
        "/auth/login",
        json={"email": TEST_EMAIL, "password": TEST_PASSWORD},
    )
    recovered = client.post(
        "/auth/login/totp",
        json={"challenge": again.json()["challenge"], "code": recovery[0]},
    )
    assert recovered.status_code == 200


def test_byok_is_stored_and_not_returned() -> None:
    secret = "byok-test-key-value"
    saved = client.put("/auth/byok", json={"api_key": secret})
    assert saved.status_code == 200
    assert saved.json()["byok_last4"] == secret[-4:]
    assert secret not in saved.text
    session = client.get("/auth/session")
    assert secret not in session.text
    assert session.json()["byok_last4"] == secret[-4:]

    os.environ["LLM_API_KEY"] = "env-key-value"
    os.environ["SUPERUSER_EMAIL"] = TEST_EMAIL
    with connect() as conn:
        conn.execute(
            "UPDATE app_config SET llm_api_key = %s WHERE id = 1",
            ("admin-key-value",),
        )
        conn.commit()
    chosen = llm_for_user(int(session.json()["id"]))
    assert chosen._api_key == secret

    cleared = client.delete("/auth/byok")
    assert cleared.status_code == 204
    after_clear = llm_for_user(int(session.json()["id"]))
    assert after_clear._api_key == "admin-key-value"

    with connect() as conn:
        conn.execute("UPDATE app_config SET llm_api_key = NULL WHERE id = 1")
        conn.commit()
    from_env = llm_for_user(int(session.json()["id"]))
    assert from_env._api_key == "env-key-value"


def test_superuser_configures_connectors_without_echoing_the_key() -> None:
    denied = client.get("/admin/config")
    assert denied.status_code == 403

    os.environ["SUPERUSER_EMAIL"] = TEST_EMAIL
    allowed = client.get("/admin/config")
    assert allowed.status_code == 200
    assert allowed.json()["byok_enabled"] is True
    assert allowed.json()["llm_api_key_set"] is False

    key = "admin-llm-key-99"
    updated = client.put(
        "/admin/config",
        json={
            "llm_model": "local-model",
            "llm_base_url": "http://127.0.0.1:11434/v1",
            "llm_api_key": key,
            "price_enabled": False,
            "byok_enabled": False,
        },
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["llm_model"] == "local-model"
    assert body["llm_base_url"] == "http://127.0.0.1:11434/v1"
    assert body["llm_api_key_last4"] == key[-4:]
    assert body["llm_api_key_set"] is True
    assert body["price_enabled"] is False
    assert body["byok_enabled"] is False
    assert key not in updated.text
    assert "llm_api_key" not in body

    stored = load_app_config()
    assert stored.llm_api_key == key
    assert stored.price_enabled is False

    asset = client.post("/watchlist", json={"symbol": "BTC"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    quote = client.get("/market/selected")
    assert quote.status_code == 503
    assert "turned off" in quote.json()["detail"]

    blocked = client.put("/auth/byok", json={"api_key": "user-byok-key"})
    assert blocked.status_code == 403
