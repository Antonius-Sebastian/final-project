"""Password rules, request limits, and authenticator codes. Stdlib only."""

from __future__ import annotations

import base64
import hashlib
import hmac
import re
import secrets
import threading
import time
import urllib.parse

from fastapi import HTTPException

_LETTER = re.compile(r"[A-Za-z]")
_NON_LETTER = re.compile(r"[^A-Za-z]")
_USERNAME = re.compile(r"^[A-Za-z0-9_]{3,32}$")
LANGUAGES = frozenset({"en", "id", "ms"})
PASSWORD_RULE = (
    "Use a password of 8 to 128 characters, with at least one letter "
    "and one number or symbol."
)

_lock = threading.Lock()
_buckets: dict[str, list[float]] = {}
_limit = 30
_window = 60.0


def password_problem(password: str) -> str | None:
    if (
        len(password) < 8
        or len(password) > 128
        or _LETTER.search(password) is None
        or _NON_LETTER.search(password) is None
    ):
        return PASSWORD_RULE
    return None


def normalize_language(value: str | None) -> str:
    if value is None or not value.strip():
        return "en"
    code = value.strip().lower()
    if code not in LANGUAGES:
        raise HTTPException(
            status_code=400,
            detail="Choose English, Bahasa Indonesia, or Bahasa Malaysia.",
        )
    return code


def normalize_username(value: str | None, *, allow_clear: bool = False) -> str | None:
    if value is None:
        return None
    text = value.strip()
    if text == "":
        if allow_clear:
            return None
        raise HTTPException(
            status_code=400,
            detail="Use 3 to 32 letters, numbers, or underscores.",
        )
    if _USERNAME.fullmatch(text) is None:
        raise HTTPException(
            status_code=400,
            detail="Use 3 to 32 letters, numbers, or underscores.",
        )
    return text


def reset_rate_limit() -> None:
    global _limit, _window
    with _lock:
        _buckets.clear()
        _limit = 30
        _window = 60.0


def set_rate_limit(*, limit: int, window_seconds: float) -> None:
    global _limit, _window
    with _lock:
        _buckets.clear()
        _limit = limit
        _window = window_seconds


def enforce_rate_limit(identity: str) -> None:
    now = time.monotonic()
    with _lock:
        previous = _buckets.get(identity, [])
        bucket = [stamp for stamp in previous if now - stamp < _window]
        if len(bucket) >= _limit:
            _buckets[identity] = bucket
            raise HTTPException(
                status_code=429,
                detail="Too many attempts. Wait a moment and try again.",
            )
        bucket.append(now)
        _buckets[identity] = bucket


def random_totp_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")


def _decode_secret(value: str) -> bytes:
    padded = value.strip().upper()
    padded += "=" * ((8 - len(padded) % 8) % 8)
    return base64.b32decode(padded, casefold=True)


def _hotp(secret: bytes, counter: int) -> str:
    digest = hmac.new(secret, counter.to_bytes(8, "big"), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    binary = int.from_bytes(digest[offset : offset + 4], "big") & 0x7FFFFFFF
    return f"{binary % 1_000_000:06d}"


def totp_code(secret: str, *, now: float | None = None) -> str:
    moment = time.time() if now is None else now
    return _hotp(_decode_secret(secret), int(moment // 30))


def verify_totp(secret: str, code: str, *, now: float | None = None) -> bool:
    token = code.strip()
    if re.fullmatch(r"\d{6}", token) is None:
        return False
    try:
        raw = _decode_secret(secret)
    except (ValueError, TypeError):
        return False
    moment = time.time() if now is None else now
    counter = int(moment // 30)
    for delta in (-1, 0, 1):
        if hmac.compare_digest(_hotp(raw, counter + delta), token):
            return True
    return False


def otpauth_url(secret: str, email: str) -> str:
    label = urllib.parse.quote(f"Analysis Room:{email}")
    issuer = urllib.parse.quote("Analysis Room")
    return f"otpauth://totp/{label}?secret={secret}&issuer={issuer}&digits=6&period=30"


def normalize_recovery_code(value: str) -> str:
    return re.sub(r"[\s-]", "", value.strip().lower())


def new_recovery_codes() -> list[str]:
    codes: list[str] = []
    for _ in range(8):
        raw = secrets.token_hex(4)
        codes.append(f"{raw[:4]}-{raw[4:]}")
    return codes
