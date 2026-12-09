"""Load apps/api/.env into os.environ without overriding existing vars."""

from __future__ import annotations

import os
from pathlib import Path

_ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
_LOADED = False


def load_env_file(path: Path | None = None) -> None:
    global _LOADED
    if _LOADED:
        return
    env_path = path or _ENV_PATH
    _LOADED = True
    if not env_path.is_file():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        if not key or key in os.environ:
            continue
        os.environ[key] = value.strip().strip("'").strip('"')
