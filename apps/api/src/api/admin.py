"""Super-user configuration for connectors, the LLM, and bring-your-own-key."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from api.app_config import last4, load_app_config, update_app_config
from api.auth import SuperUserId

router = APIRouter(tags=["admin"])


class ConfigOut(BaseModel):
    llm_base_url: str | None
    llm_model: str | None
    llm_api_key_last4: str | None
    llm_api_key_set: bool
    byok_enabled: bool
    price_enabled: bool
    news_enabled: bool
    sentiment_enabled: bool
    onchain_enabled: bool
    price_base_url: str | None
    news_base_url: str | None
    sentiment_base_url: str | None
    onchain_base_url: str | None


class ConfigUpdate(BaseModel):
    llm_base_url: str | None = None
    llm_model: str | None = None
    llm_api_key: str | None = None
    clear_llm_api_key: bool = False
    byok_enabled: bool | None = None
    price_enabled: bool | None = None
    news_enabled: bool | None = None
    sentiment_enabled: bool | None = None
    onchain_enabled: bool | None = None
    price_base_url: str | None = None
    news_base_url: str | None = None
    sentiment_base_url: str | None = None
    onchain_base_url: str | None = None


def _to_out(cfg) -> ConfigOut:
    return ConfigOut(
        llm_base_url=cfg.llm_base_url,
        llm_model=cfg.llm_model,
        llm_api_key_last4=last4(cfg.llm_api_key),
        llm_api_key_set=bool(cfg.llm_api_key),
        byok_enabled=cfg.byok_enabled,
        price_enabled=cfg.price_enabled,
        news_enabled=cfg.news_enabled,
        sentiment_enabled=cfg.sentiment_enabled,
        onchain_enabled=cfg.onchain_enabled,
        price_base_url=cfg.price_base_url,
        news_base_url=cfg.news_base_url,
        sentiment_base_url=cfg.sentiment_base_url,
        onchain_base_url=cfg.onchain_base_url,
    )


def _optional_url(value: str | None, *, set_: bool) -> str | None:
    if not set_:
        return None
    if value is None or not value.strip():
        return ""
    text = value.strip()
    if len(text) > 300 or not text.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="Use an http or https URL.")
    if "?" in text or " " in text:
        raise HTTPException(status_code=400, detail="Use an http or https URL.")
    return text.rstrip("/")


@router.get("/admin/config")
def read_config(_user_id: SuperUserId) -> ConfigOut:
    return _to_out(load_app_config())


@router.put("/admin/config")
def write_config(body: ConfigUpdate, _user_id: SuperUserId) -> ConfigOut:
    fields = body.model_fields_set
    changes: dict[str, object] = {}
    for flag in (
        "byok_enabled",
        "price_enabled",
        "news_enabled",
        "sentiment_enabled",
        "onchain_enabled",
    ):
        if flag in fields:
            changes[flag] = bool(getattr(body, flag))
    for url_field in (
        "llm_base_url",
        "price_base_url",
        "news_base_url",
        "sentiment_base_url",
        "onchain_base_url",
    ):
        if url_field in fields:
            cleaned = _optional_url(getattr(body, url_field), set_=True)
            changes[url_field] = cleaned or None
    if "llm_model" in fields:
        model = (body.llm_model or "").strip()
        if model and (len(model) > 120 or any(ch.isspace() for ch in model)):
            raise HTTPException(status_code=400, detail="Enter a model name.")
        changes["llm_model"] = model or None
    if body.clear_llm_api_key:
        changes["llm_api_key"] = None
    elif "llm_api_key" in fields and body.llm_api_key is not None:
        key = body.llm_api_key.strip()
        if key and (len(key) < 8 or len(key) > 256):
            raise HTTPException(
                status_code=400,
                detail="Use a key between 8 and 256 characters.",
            )
        if key:
            changes["llm_api_key"] = key
    return _to_out(update_app_config(changes))
