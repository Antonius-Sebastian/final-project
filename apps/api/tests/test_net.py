import urllib.error
import urllib.request

from api.net import open_bytes


class _Response:
    def __init__(self, payload: bytes) -> None:
        self._payload = payload

    def read(self) -> bytes:
        return self._payload

    def __enter__(self):
        return self

    def __exit__(self, *args) -> None:
        return None


def test_open_bytes_retries_transient_http_then_succeeds() -> None:
    calls = {"n": 0}

    def opener(request, timeout):
        calls["n"] += 1
        if calls["n"] < 3:
            raise urllib.error.HTTPError(
                request.full_url,
                503,
                "unavailable",
                hdrs=None,
                fp=None,
            )
        return _Response(b"ok")

    body = open_bytes(
        urllib.request.Request("https://example.test/x"),
        timeout=1,
        attempts=3,
        sleep=lambda _delay: None,
        opener=opener,
    )
    assert body == b"ok"
    assert calls["n"] == 3


def test_open_bytes_does_not_retry_a_client_error() -> None:
    calls = {"n": 0}

    def opener(request, timeout):
        calls["n"] += 1
        error = urllib.error.HTTPError(
            request.full_url,
            404,
            "missing",
            hdrs=None,
            fp=None,
        )
        raise error

    try:
        open_bytes(
            urllib.request.Request("https://example.test/missing"),
            timeout=1,
            attempts=3,
            sleep=lambda _delay: None,
            opener=opener,
        )
    except urllib.error.HTTPError as exc:
        assert exc.code == 404
    else:
        raise AssertionError("expected HTTPError")
    assert calls["n"] == 1
