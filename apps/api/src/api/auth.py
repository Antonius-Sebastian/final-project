"""Email and password accounts with a server-side session cookie."""

from __future__ import annotations

import base64
import hashlib
import hmac
import os
import re
import secrets
from typing import Annotated

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel

from api.app_config import last4, load_app_config
from api.db import connect
from api.security import (
    enforce_rate_limit,
    new_recovery_codes,
    normalize_language,
    normalize_recovery_code,
    normalize_username,
    otpauth_url,
    password_problem,
    random_totp_secret,
    verify_totp,
)

router = APIRouter(tags=["auth"])

COOKIE_NAME = "session"
SESSION_SECONDS = 14 * 24 * 60 * 60
RESET_SECONDS = 30 * 60
CHALLENGE_SECONDS = 5 * 60
_SCRYPT_N = 2**14
_SCRYPT_R = 8
_SCRYPT_P = 1
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_USER_COLUMNS = "id, email, username, language, is_superuser, totp_enabled, llm_api_key"
_dummy_hash: str | None = None


class Credentials(BaseModel):
    email: str
    password: str
    username: str | None = None
    language: str | None = None


class UserOut(BaseModel):
    id: int
    email: str
    username: str | None = None
    language: str = "en"
    is_superuser: bool = False
    totp_enabled: bool = False
    byok_last4: str | None = None
    byok_allowed: bool = True


class TotpChallengeOut(BaseModel):
    totp_required: bool = True
    challenge: str


class PasswordChange(BaseModel):
    current_password: str
    new_password: str


class ProfilePatch(BaseModel):
    username: str | None = None
    language: str | None = None


class ByokBody(BaseModel):
    api_key: str


class ForgotBody(BaseModel):
    email: str


class ForgotOut(BaseModel):
    accepted: bool = True
    reset_code: str | None = None


class ResetBody(BaseModel):
    email: str
    reset_code: str
    new_password: str


class TotpSetupOut(BaseModel):
    secret: str
    otpauth_url: str


class TotpCode(BaseModel):
    code: str


class TotpConfirmOut(BaseModel):
    enabled: bool = True
    recovery_codes: list[str]


class TotpDisable(BaseModel):
    password: str
    code: str


class TotpLogin(BaseModel):
    challenge: str
    code: str


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii")


def _b64decode(value: str) -> bytes | None:
    try:
        return base64.urlsafe_b64decode(value.encode("ascii"))
    except (ValueError, UnicodeError):
        return None


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(
        password.encode(),
        salt=salt,
        n=_SCRYPT_N,
        r=_SCRYPT_R,
        p=_SCRYPT_P,
        dklen=32,
    )
    return f"scrypt${_SCRYPT_N}${_SCRYPT_R}${_SCRYPT_P}${_b64(salt)}${_b64(digest)}"


def _dummy() -> str:
    global _dummy_hash
    if _dummy_hash is None:
        _dummy_hash = hash_password("dummy-password")
    return _dummy_hash


def _check_stored(password: str, stored: str) -> bool:
    parts = stored.split("$")
    if len(parts) != 6 or parts[0] != "scrypt":
        return False
    try:
        n = int(parts[1])
        r = int(parts[2])
        p = int(parts[3])
    except ValueError:
        return False
    if n != _SCRYPT_N or r != _SCRYPT_R or p != _SCRYPT_P:
        return False
    salt = _b64decode(parts[4])
    expected = _b64decode(parts[5])
    if salt is None or expected is None:
        return False
    digest = hashlib.scrypt(
        password.encode(),
        salt=salt,
        n=n,
        r=r,
        p=p,
        dklen=len(expected),
    )
    return hmac.compare_digest(digest, expected)


def verify_password(password: str, stored: str | None) -> bool:
    ok = _check_stored(password, stored if stored else _dummy())
    if stored is None:
        return False
    return ok


def _cookie_secure() -> bool:
    return os.environ.get("SESSION_COOKIE_SECURE", "").strip().lower() in {
        "1",
        "true",
        "yes",
    }


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _reveal_reset_code() -> bool:
    raw = os.environ.get("PASSWORD_RESET_REVEAL", "true").strip().lower()
    return raw not in {"0", "false", "no"}


def _client_host(request: Request) -> str:
    if request.client is None or not request.client.host:
        return "local"
    return request.client.host


def _limit(request: Request, action: str) -> None:
    enforce_rate_limit(f"{action}:{_client_host(request)}")


def _normalized_email(email: str) -> str:
    cleaned = email.strip().lower()
    if _EMAIL.fullmatch(cleaned) is None or len(cleaned) > 254:
        raise HTTPException(status_code=400, detail="Enter an email address.")
    return cleaned


def _require_password(password: str) -> str:
    problem = password_problem(password)
    if problem is not None:
        raise HTTPException(status_code=400, detail=problem)
    return password


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        max_age=SESSION_SECONDS,
        httponly=True,
        samesite="lax",
        secure=_cookie_secure(),
        path="/",
    )


def _clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=COOKIE_NAME,
        httponly=True,
        samesite="lax",
        secure=_cookie_secure(),
        path="/",
    )


def _insert_session(conn: psycopg.Connection, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    conn.execute(
        """
        INSERT INTO user_session (token_hash, user_id, expires_at)
        VALUES (%s, %s, now() + make_interval(secs => %s))
        """,
        (_token_hash(token), user_id, SESSION_SECONDS),
    )
    return token


def _starting_cash() -> float:
    from api.paper_trades import STARTING_CASH_USD

    return STARTING_CASH_USD


def _byok_allowed(conn: psycopg.Connection) -> bool:
    row = conn.execute("SELECT byok_enabled FROM app_config WHERE id = 1").fetchone()
    if row is None:
        return True
    return bool(row["byok_enabled"])


def _user_out(row: dict, *, byok_allowed: bool) -> UserOut:
    key = row.get("llm_api_key")
    stored = key if isinstance(key, str) else None
    username = row.get("username")
    return UserOut(
        id=int(row["id"]),
        email=str(row["email"]),
        username=str(username) if isinstance(username, str) and username else None,
        language=str(row.get("language") or "en"),
        is_superuser=bool(row.get("is_superuser")),
        totp_enabled=bool(row.get("totp_enabled")),
        byok_last4=last4(stored),
        byok_allowed=byok_allowed,
    )


def _load_user(conn: psycopg.Connection, user_id: int) -> dict | None:
    return conn.execute(
        f"SELECT {_USER_COLUMNS} FROM app_user WHERE id = %s",
        (user_id,),
    ).fetchone()


def require_user(request: Request) -> int:
    token = request.cookies.get(COOKIE_NAME)
    if not token:
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    user_id: int | None = None
    try:
        with connect() as conn:
            row = conn.execute(
                """
                SELECT user_id, expires_at > now() AS active
                FROM user_session
                WHERE token_hash = %s
                """,
                (_token_hash(token),),
            ).fetchone()
            if row is not None and row["active"]:
                user_id = int(row["user_id"])
            elif row is not None:
                conn.execute(
                    "DELETE FROM user_session WHERE token_hash = %s",
                    (_token_hash(token),),
                )
                conn.commit()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The account store is unavailable.",
        ) from None
    if user_id is None:
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    return user_id


UserId = Annotated[int, Depends(require_user)]


def require_superuser(user_id: UserId) -> int:
    try:
        with connect() as conn:
            row = conn.execute(
                "SELECT is_superuser FROM app_user WHERE id = %s",
                (user_id,),
            ).fetchone()
    except psycopg.OperationalError:
        raise _store_unavailable() from None
    if row is None or not row["is_superuser"]:
        raise HTTPException(status_code=403, detail="A super user is required.")
    return user_id


SuperUserId = Annotated[int, Depends(require_superuser)]


def _store_unavailable() -> HTTPException:
    return HTTPException(
        status_code=503,
        detail="The account store is unavailable.",
    )


def _duplicate_message(exc: psycopg.errors.UniqueViolation) -> str:
    name = exc.diag.constraint_name or ""
    if "username" in name:
        return "That username is already taken."
    return "An account with that email already exists."


@router.post("/auth/register", status_code=201)
def register(body: Credentials, request: Request, response: Response) -> UserOut:
    _limit(request, "register")
    email = _normalized_email(body.email)
    password = _require_password(body.password)
    username = normalize_username(body.username)
    language = normalize_language(body.language)
    password_hash = hash_password(password)
    duplicate_detail: str | None = None
    created: UserOut | None = None
    token: str | None = None
    try:
        with connect() as conn:
            try:
                row = conn.execute(
                    """
                    INSERT INTO app_user (email, password_hash, username, language)
                    VALUES (%s, %s, %s, %s)
                    RETURNING id, email, username, language, is_superuser,
                              totp_enabled, llm_api_key
                    """,
                    (email, password_hash, username, language),
                ).fetchone()
            except psycopg.errors.UniqueViolation as exc:
                conn.rollback()
                duplicate_detail = _duplicate_message(exc)
                row = None
            if row is not None:
                conn.execute(
                    """
                    INSERT INTO paper_account (user_id, cash_usd)
                    VALUES (%s, %s)
                    """,
                    (row["id"], _starting_cash()),
                )
                token = _insert_session(conn, int(row["id"]))
                allowed = _byok_allowed(conn)
                conn.commit()
                created = _user_out(row, byok_allowed=allowed)
    except psycopg.OperationalError:
        raise _store_unavailable() from None
    if duplicate_detail is not None:
        raise HTTPException(status_code=409, detail=duplicate_detail)
    if created is None or token is None:
        raise HTTPException(status_code=500, detail="The account was not saved.")
    _set_session_cookie(response, token)
    return created


@router.post("/auth/login")
def login(
    body: Credentials, request: Request, response: Response
) -> UserOut | TotpChallengeOut:
    _limit(request, "login")
    email = _normalized_email(body.email)
    password = body.password
    if len(password) > 128:
        password = ""
    challenge: str | None = None
    token: str | None = None
    user: UserOut | None = None
    try:
        with connect() as conn:
            row = conn.execute(
                f"""
                SELECT {_USER_COLUMNS}, password_hash
                FROM app_user
                WHERE email = %s
                """,
                (email,),
            ).fetchone()
            stored = str(row["password_hash"]) if row is not None else None
            if row is None or not verify_password(password, stored):
                raise HTTPException(
                    status_code=401,
                    detail="Email or password is incorrect.",
                )
            if row["totp_enabled"]:
                challenge = secrets.token_urlsafe(32)
                conn.execute(
                    """
                    INSERT INTO login_challenge (token_hash, user_id, expires_at)
                    VALUES (%s, %s, now() + make_interval(secs => %s))
                    """,
                    (_token_hash(challenge), int(row["id"]), CHALLENGE_SECONDS),
                )
                conn.commit()
            else:
                token = _insert_session(conn, int(row["id"]))
                user = _user_out(row, byok_allowed=_byok_allowed(conn))
                conn.commit()
    except HTTPException:
        raise
    except psycopg.OperationalError:
        raise _store_unavailable() from None
    if challenge is not None:
        return TotpChallengeOut(challenge=challenge)
    if user is None or token is None:
        raise HTTPException(status_code=500, detail="The account was not saved.")
    _set_session_cookie(response, token)
    return user


@router.post("/auth/login/totp")
def login_totp(body: TotpLogin, request: Request, response: Response) -> UserOut:
    _limit(request, "totp")
    code = body.code.strip()
    if not code or len(code) > 32:
        raise HTTPException(
            status_code=401,
            detail="That authenticator code is not valid.",
        )
    token: str | None = None
    user: UserOut | None = None
    try:
        with connect() as conn:
            challenge = conn.execute(
                """
                SELECT user_id, expires_at > now() AS active
                FROM login_challenge
                WHERE token_hash = %s
                """,
                (_token_hash(body.challenge),),
            ).fetchone()
            if challenge is None or not challenge["active"]:
                raise HTTPException(
                    status_code=401,
                    detail="That sign-in challenge has expired. Log in again.",
                )
            user_id = int(challenge["user_id"])
            row = _load_user(conn, user_id)
            if row is None or not row["totp_enabled"]:
                raise HTTPException(
                    status_code=401,
                    detail="That authenticator code is not valid.",
                )
            secret = conn.execute(
                "SELECT totp_secret FROM app_user WHERE id = %s",
                (user_id,),
            ).fetchone()
            stored_secret = (
                str(secret["totp_secret"])
                if secret is not None and secret["totp_secret"]
                else ""
            )
            matched = verify_totp(stored_secret, code)
            if not matched:
                matched = _consume_recovery(conn, user_id, code)
            if not matched:
                raise HTTPException(
                    status_code=401,
                    detail="That authenticator code is not valid.",
                )
            conn.execute(
                "DELETE FROM login_challenge WHERE token_hash = %s",
                (_token_hash(body.challenge),),
            )
            token = _insert_session(conn, user_id)
            user = _user_out(row, byok_allowed=_byok_allowed(conn))
            conn.commit()
    except HTTPException:
        raise
    except psycopg.OperationalError:
        raise _store_unavailable() from None
    if user is None or token is None:
        raise HTTPException(status_code=500, detail="The account was not saved.")
    _set_session_cookie(response, token)
    return user


def _consume_recovery(conn: psycopg.Connection, user_id: int, code: str) -> bool:
    digest = _token_hash(normalize_recovery_code(code))
    row = conn.execute(
        """
        SELECT id FROM totp_recovery_code
        WHERE user_id = %s AND code_hash = %s AND used_at IS NULL
        """,
        (user_id, digest),
    ).fetchone()
    if row is None:
        return False
    conn.execute(
        "UPDATE totp_recovery_code SET used_at = now() WHERE id = %s",
        (row["id"],),
    )
    return True


@router.post("/auth/password", status_code=204)
def change_password(body: PasswordChange, user_id: UserId) -> None:
    current = body.current_password
    new = body.new_password
    problem = password_problem(new)
    if problem is not None:
        raise HTTPException(status_code=400, detail=problem)
    try:
        with connect() as conn:
            row = conn.execute(
                "SELECT password_hash FROM app_user WHERE id = %s",
                (user_id,),
            ).fetchone()
            stored = str(row["password_hash"]) if row is not None else None
            password_ok = row is not None and verify_password(current, stored)
            if row is None or len(current) > 128 or not password_ok:
                raise HTTPException(
                    status_code=401,
                    detail="Current password is incorrect.",
                )
            if current == new:
                raise HTTPException(
                    status_code=400,
                    detail="Choose a new password that differs from the current one.",
                )
            conn.execute(
                "UPDATE app_user SET password_hash = %s WHERE id = %s",
                (hash_password(new), user_id),
            )
            conn.commit()
    except HTTPException:
        raise
    except psycopg.OperationalError:
        raise _store_unavailable() from None


@router.patch("/auth/profile")
def update_profile(body: ProfilePatch, user_id: UserId) -> UserOut:
    fields = body.model_fields_set
    if not fields:
        raise HTTPException(status_code=400, detail="Nothing to update.")
    username_set = "username" in fields
    language_set = "language" in fields
    username = (
        normalize_username(body.username, allow_clear=True) if username_set else None
    )
    language = normalize_language(body.language) if language_set else None
    try:
        with connect() as conn:
            if username_set:
                conn.execute(
                    "UPDATE app_user SET username = %s WHERE id = %s",
                    (username, user_id),
                )
            if language_set and language is not None:
                conn.execute(
                    "UPDATE app_user SET language = %s WHERE id = %s",
                    (language, user_id),
                )
            row = _load_user(conn, user_id)
            if row is None:
                raise HTTPException(status_code=401, detail="Sign in to continue.")
            allowed = _byok_allowed(conn)
            conn.commit()
            return _user_out(row, byok_allowed=allowed)
    except psycopg.errors.UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="That username is already taken.",
        ) from None
    except psycopg.OperationalError:
        raise _store_unavailable() from None


@router.put("/auth/byok")
def set_byok(body: ByokBody, user_id: UserId) -> UserOut:
    key = body.api_key.strip()
    if len(key) < 8 or len(key) > 256:
        raise HTTPException(
            status_code=400,
            detail="Use a key between 8 and 256 characters.",
        )
    try:
        cfg = load_app_config()
    except psycopg.OperationalError:
        raise _store_unavailable() from None
    if not cfg.byok_enabled:
        raise HTTPException(
            status_code=403,
            detail="Bring-your-own-key is turned off.",
        )
    try:
        with connect() as conn:
            conn.execute(
                "UPDATE app_user SET llm_api_key = %s WHERE id = %s",
                (key, user_id),
            )
            row = _load_user(conn, user_id)
            if row is None:
                raise HTTPException(status_code=401, detail="Sign in to continue.")
            conn.commit()
            return _user_out(row, byok_allowed=True)
    except psycopg.OperationalError:
        raise _store_unavailable() from None


@router.delete("/auth/byok", status_code=204)
def clear_byok(user_id: UserId) -> None:
    try:
        with connect() as conn:
            conn.execute(
                "UPDATE app_user SET llm_api_key = NULL WHERE id = %s",
                (user_id,),
            )
            conn.commit()
    except psycopg.OperationalError:
        raise _store_unavailable() from None


@router.post("/auth/forgot-password")
def forgot_password(body: ForgotBody, request: Request) -> ForgotOut:
    _limit(request, "forgot")
    email = _normalized_email(body.email)
    code = secrets.token_urlsafe(18)
    digest = _token_hash(code)
    issued = False
    try:
        with connect() as conn:
            row = conn.execute(
                "SELECT id FROM app_user WHERE email = %s",
                (email,),
            ).fetchone()
            if row is not None:
                conn.execute(
                    """
                    UPDATE password_reset
                    SET used_at = now()
                    WHERE user_id = %s AND used_at IS NULL
                    """,
                    (row["id"],),
                )
                conn.execute(
                    """
                    INSERT INTO password_reset (user_id, token_hash, expires_at)
                    VALUES (%s, %s, now() + make_interval(secs => %s))
                    """,
                    (row["id"], digest, RESET_SECONDS),
                )
                issued = True
            conn.commit()
    except psycopg.OperationalError:
        raise _store_unavailable() from None
    shown = code if issued and _reveal_reset_code() else None
    return ForgotOut(accepted=True, reset_code=shown)


@router.post("/auth/reset-password", status_code=204)
def reset_password(body: ResetBody, request: Request) -> None:
    _limit(request, "reset")
    email = _normalized_email(body.email)
    new = _require_password(body.new_password)
    code = body.reset_code.strip()
    if not code or len(code) > 200:
        raise HTTPException(status_code=401, detail="That reset code is not valid.")
    try:
        with connect() as conn:
            row = conn.execute(
                "SELECT id, password_hash FROM app_user WHERE email = %s",
                (email,),
            ).fetchone()
            reset = None
            if row is not None:
                reset = conn.execute(
                    """
                    SELECT id
                    FROM password_reset
                    WHERE user_id = %s
                      AND token_hash = %s
                      AND used_at IS NULL
                      AND expires_at > now()
                    """,
                    (row["id"], _token_hash(code)),
                ).fetchone()
            if row is None or reset is None:
                raise HTTPException(
                    status_code=401,
                    detail="That reset code is not valid.",
                )
            conn.execute(
                "UPDATE app_user SET password_hash = %s WHERE id = %s",
                (hash_password(new), row["id"]),
            )
            conn.execute(
                "UPDATE password_reset SET used_at = now() WHERE id = %s",
                (reset["id"],),
            )
            conn.execute(
                "DELETE FROM user_session WHERE user_id = %s",
                (row["id"],),
            )
            conn.commit()
    except HTTPException:
        raise
    except psycopg.OperationalError:
        raise _store_unavailable() from None


@router.post("/auth/totp/setup")
def setup_totp(user_id: UserId) -> TotpSetupOut:
    secret = random_totp_secret()
    try:
        with connect() as conn:
            row = conn.execute(
                "SELECT email, totp_enabled FROM app_user WHERE id = %s",
                (user_id,),
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=401, detail="Sign in to continue.")
            if row["totp_enabled"]:
                raise HTTPException(
                    status_code=409,
                    detail="Turn off the authenticator before creating a new one.",
                )
            conn.execute(
                "UPDATE app_user SET totp_pending_secret = %s WHERE id = %s",
                (secret, user_id),
            )
            conn.commit()
            email = str(row["email"])
    except HTTPException:
        raise
    except psycopg.OperationalError:
        raise _store_unavailable() from None
    return TotpSetupOut(secret=secret, otpauth_url=otpauth_url(secret, email))


@router.post("/auth/totp/confirm")
def confirm_totp(body: TotpCode, user_id: UserId) -> TotpConfirmOut:
    try:
        with connect() as conn:
            row = conn.execute(
                "SELECT totp_pending_secret FROM app_user WHERE id = %s",
                (user_id,),
            ).fetchone()
            pending = (
                str(row["totp_pending_secret"])
                if row is not None and row["totp_pending_secret"]
                else ""
            )
            if not pending or not verify_totp(pending, body.code):
                raise HTTPException(
                    status_code=401,
                    detail="That authenticator code is not valid.",
                )
            codes = new_recovery_codes()
            conn.execute(
                "DELETE FROM totp_recovery_code WHERE user_id = %s",
                (user_id,),
            )
            for code in codes:
                conn.execute(
                    """
                    INSERT INTO totp_recovery_code (user_id, code_hash)
                    VALUES (%s, %s)
                    """,
                    (user_id, _token_hash(normalize_recovery_code(code))),
                )
            conn.execute(
                """
                UPDATE app_user
                SET totp_secret = totp_pending_secret,
                    totp_pending_secret = NULL,
                    totp_enabled = true
                WHERE id = %s
                """,
                (user_id,),
            )
            conn.commit()
    except HTTPException:
        raise
    except psycopg.OperationalError:
        raise _store_unavailable() from None
    return TotpConfirmOut(recovery_codes=codes)


@router.post("/auth/totp/disable", status_code=204)
def disable_totp(body: TotpDisable, user_id: UserId) -> None:
    try:
        with connect() as conn:
            row = conn.execute(
                """
                SELECT password_hash, totp_secret, totp_enabled
                FROM app_user WHERE id = %s
                """,
                (user_id,),
            ).fetchone()
            stored = str(row["password_hash"]) if row is not None else None
            if (
                row is None
                or len(body.password) > 128
                or not verify_password(body.password, stored)
            ):
                raise HTTPException(
                    status_code=401,
                    detail="Current password is incorrect.",
                )
            secret = str(row["totp_secret"] or "")
            code_ok = verify_totp(secret, body.code) or _consume_recovery(
                conn, user_id, body.code
            )
            if not row["totp_enabled"] or not code_ok:
                raise HTTPException(
                    status_code=401,
                    detail="That authenticator code is not valid.",
                )
            conn.execute(
                """
                UPDATE app_user
                SET totp_enabled = false,
                    totp_secret = NULL,
                    totp_pending_secret = NULL
                WHERE id = %s
                """,
                (user_id,),
            )
            conn.execute(
                "DELETE FROM totp_recovery_code WHERE user_id = %s",
                (user_id,),
            )
            conn.commit()
    except HTTPException:
        raise
    except psycopg.OperationalError:
        raise _store_unavailable() from None


@router.post("/auth/logout", status_code=204)
def logout(request: Request, response: Response) -> None:
    token = request.cookies.get(COOKIE_NAME)
    if token:
        try:
            with connect() as conn:
                conn.execute(
                    "DELETE FROM user_session WHERE token_hash = %s",
                    (_token_hash(token),),
                )
                conn.commit()
        except psycopg.OperationalError:
            raise _store_unavailable() from None
    _clear_session_cookie(response)


@router.get("/auth/session")
def session(user_id: UserId) -> UserOut:
    try:
        with connect() as conn:
            row = _load_user(conn, user_id)
            allowed = _byok_allowed(conn) if row is not None else True
    except psycopg.OperationalError:
        raise _store_unavailable() from None
    if row is None:
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    return _user_out(row, byok_allowed=allowed)
