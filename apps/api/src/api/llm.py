"""OpenAI-compatible Chat Completions client (temporary; see open-decisions)."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from typing import Protocol

from api.env_file import load_env_file

load_env_file()

# Google Gemini free-tier via OpenAI-compatible Chat Completions (temporary).
_DEFAULT_LLM_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai"
_DEFAULT_LLM_MODEL = "gemini-flash-lite-latest"


class LlmError(Exception):
    """The LLM service could not complete the request."""


class LlmClient(Protocol):
    def complete(self, *, system: str, user: str) -> str: ...


def llm_base_url() -> str:
    return os.environ.get("LLM_BASE_URL", _DEFAULT_LLM_BASE_URL).rstrip("/")


def llm_model() -> str:
    return os.environ.get("LLM_MODEL", _DEFAULT_LLM_MODEL)


def llm_api_key() -> str | None:
    value = os.environ.get("LLM_API_KEY", "").strip()
    return value or None


class OpenAiCompatibleLlm:
    """Calls POST {base}/chat/completions with a single user turn."""

    def __init__(
        self,
        *,
        base_url: str | None = None,
        model: str | None = None,
        api_key: str | None = None,
        timeout_seconds: float = 60.0,
    ) -> None:
        self._base_url = (base_url or llm_base_url()).rstrip("/")
        self._model = model or llm_model()
        self._api_key = api_key if api_key is not None else llm_api_key()
        self._timeout = timeout_seconds

    def complete(self, *, system: str, user: str) -> str:
        if not self._api_key:
            raise LlmError(
                "LLM_API_KEY is not set. Add it to the API environment "
                "(see apps/api/.env.example)."
            )
        payload = {
            "model": self._model,
            "temperature": 0.4,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
        }
        request = urllib.request.Request(
            f"{self._base_url}/chat/completions",
            data=json.dumps(payload).encode("utf-8"),
            method="POST",
            headers={
                "Accept": "application/json",
                "Content-Type": "application/json",
                "Authorization": f"Bearer {self._api_key}",
                "User-Agent": "final-project-api",
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=self._timeout) as response:
                body = response.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")[:200]
            raise LlmError(
                f"LLM service returned HTTP {exc.code}."
                + (f" {detail}" if detail else "")
            ) from exc
        except urllib.error.URLError as exc:
            raise LlmError("LLM service is unreachable.") from exc
        try:
            data = json.loads(body)
        except json.JSONDecodeError as exc:
            raise LlmError("LLM service returned invalid JSON.") from exc
        try:
            content = data["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError) as exc:
            raise LlmError("LLM service returned an unexpected payload.") from exc
        if not isinstance(content, str) or not content.strip():
            raise LlmError("LLM service returned empty content.")
        return content.strip()


default_llm_client: LlmClient = OpenAiCompatibleLlm()
