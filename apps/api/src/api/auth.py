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

from api.db import connect

router = APIRouter(tags=["auth"])

COOKIE_NAME = "session"
SESSION_SECONDS = 14 * 24 * 60 * 60
_SCRYPT_N = 2**14
_SCRYPT_R = 8
_SCRYPT_P = 1
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_dummy_hash: str | None = None


class Credentials(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    email: str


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


def _normalized_credentials(body: Credentials) -> tuple[str, str]:
    email = body.email.strip().lower()
    password = body.password
    if _EMAIL.fullmatch(email) is None or len(email) > 254:
        raise HTTPException(
            status_code=400,
            detail="Enter an email address.",
        )
    if len(password) < 8 or len(password) > 128:
        raise HTTPException(
            status_code=400,
            detail="Use a password of 8 to 128 characters.",
        )
    return email, password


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


def _store_unavailable() -> HTTPException:
    return HTTPException(
        status_code=503,
        detail="The account store is unavailable.",
    )


@router.post("/auth/register", status_code=201)
def register(body: Credentials, response: Response) -> UserOut:
    email, password = _normalized_credentials(body)
    password_hash = hash_password(password)
    duplicate = False
    created: UserOut | None = None
    token: str | None = None
    try:
        with connect() as conn:
            try:
                row = conn.execute(
                    """
                    INSERT INTO app_user (email, password_hash)
                    VALUES (%s, %s)
                    RETURNING id, email
                    """,
                    (email, password_hash),
                ).fetchone()
            except psycopg.errors.UniqueViolation:
                conn.rollback()
                duplicate = True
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
                conn.commit()
                created = UserOut(id=int(row["id"]), email=str(row["email"]))
    except psycopg.OperationalError:
        raise _store_unavailable() from None
    if duplicate:
        raise HTTPException(
            status_code=409,
            detail="An account with that email already exists.",
        )
    if created is None or token is None:
        raise HTTPException(status_code=500, detail="The account was not saved.")
    _set_session_cookie(response, token)
    return created


@router.post("/auth/login")
def login(body: Credentials, response: Response) -> UserOut:
    email, password = _normalized_credentials(body)
    try:
        with connect() as conn:
            row = conn.execute(
                """
                SELECT id, email, password_hash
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
            token = _insert_session(conn, int(row["id"]))
            conn.commit()
            user = UserOut(id=int(row["id"]), email=str(row["email"]))
    except HTTPException:
        raise
    except psycopg.OperationalError:
        raise _store_unavailable() from None
    _set_session_cookie(response, token)
    return user


class PasswordChange(BaseModel):
    current_password: str
    new_password: str


@router.post("/auth/password", status_code=204)
def change_password(body: PasswordChange, user_id: UserId) -> None:
    current = body.current_password
    new = body.new_password
    if len(new) < 8 or len(new) > 128:
        raise HTTPException(
            status_code=400,
            detail="Use a password of 8 to 128 characters.",
        )
    try:
        with connect() as conn:
            row = conn.execute(
                "SELECT password_hash FROM app_user WHERE id = %s",
                (user_id,),
            ).fetchone()
            stored = str(row["password_hash"]) if row is not None else None
            if (
                row is None
                or len(current) > 128
                or not verify_password(current, stored)
            ):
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
            row = conn.execute(
                "SELECT id, email FROM app_user WHERE id = %s",
                (user_id,),
            ).fetchone()
    except psycopg.OperationalError:
        raise _store_unavailable() from None
    if row is None:
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    return UserOut(id=int(row["id"]), email=str(row["email"]))
