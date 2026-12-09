"""Bounded retries for transient provider and LLM failures.

Secret management and deployment stay out of this. A failed call still becomes
a section error after the retries are used up.
"""

from __future__ import annotations

import time
import urllib.error
import urllib.request
from collections.abc import Callable

TRANSIENT_STATUS = frozenset({429, 502, 503, 504})

Opener = Callable[..., object]


def open_bytes(
    request: urllib.request.Request,
    *,
    timeout: float,
    attempts: int = 3,
    sleep: Callable[[float], None] = time.sleep,
    opener: Opener | None = None,
) -> bytes:
    """Read a response body. Retry connection errors and HTTP 429/502/503/504."""
    open_url = opener or urllib.request.urlopen
    delay = 0.05
    last_error: Exception | None = None
    for attempt in range(attempts):
        try:
            with open_url(request, timeout=timeout) as response:
                body = response.read()
        except urllib.error.HTTPError as exc:
            try:
                exc.read()
            except Exception:
                pass
            if exc.code not in TRANSIENT_STATUS or attempt == attempts - 1:
                raise
            last_error = exc
        except urllib.error.URLError as exc:
            if attempt == attempts - 1:
                raise
            last_error = exc
        else:
            if isinstance(body, bytes):
                return body
            return str(body).encode("utf-8")
        sleep(delay)
        delay *= 2
    if last_error is not None:
        raise last_error
    raise RuntimeError("The request was not completed.")
