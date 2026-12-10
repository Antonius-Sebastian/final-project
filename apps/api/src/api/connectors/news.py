"""News connector. Temporary provider: Google News RSS (see open-decisions)."""

from __future__ import annotations

import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from typing import Protocol

from api.net import open_bytes


class NewsLookupError(Exception):
    """The provider could not return news for the asset."""


@dataclass(frozen=True)
class NewsItem:
    title: str
    url: str
    source: str | None
    published_at: datetime | None


class NewsConnector(Protocol):
    def fetch_news(
        self, symbol: str, *, limit: int = 5, language: str = "en"
    ) -> list[NewsItem]: ...


class GoogleNewsRssConnector:
    """Fetches recent headlines from Google News RSS for a symbol."""

    def __init__(
        self,
        *,
        base_url: str = "https://news.google.com/rss/search",
        timeout_seconds: float = 10.0,
    ) -> None:
        self._base_url = base_url
        self._timeout = timeout_seconds

    def fetch_news(
        self, symbol: str, *, limit: int = 5, language: str = "en"
    ) -> list[NewsItem]:
        key = symbol.strip().upper()
        if not key:
            raise NewsLookupError("Symbol is required.")
        locales = {
            "en": ("en-US", "US", "US:en"),
            "id": ("id", "ID", "ID:id"),
            "ms": ("ms", "MY", "MY:ms"),
        }
        hl, gl, ceid = locales.get(language, locales["en"])
        params = urllib.parse.urlencode(
            {
                "q": f"{key} cryptocurrency",
                "hl": hl,
                "gl": gl,
                "ceid": ceid,
            }
        )
        root = self._get_rss(f"{self._base_url}?{params}")
        items: list[NewsItem] = []
        for node in root.findall("./channel/item"):
            title = (node.findtext("title") or "").strip()
            url = (node.findtext("link") or "").strip()
            if not title or not url:
                continue
            source = (node.findtext("source") or "").strip() or None
            published_raw = (node.findtext("pubDate") or "").strip()
            published_at: datetime | None = None
            if published_raw:
                try:
                    published_at = parsedate_to_datetime(published_raw)
                    if published_at.tzinfo is None:
                        published_at = published_at.replace(tzinfo=UTC)
                except (TypeError, ValueError, IndexError):
                    published_at = None
            items.append(
                NewsItem(
                    title=title,
                    url=url,
                    source=source,
                    published_at=published_at,
                )
            )
            if len(items) >= limit:
                break
        return items

    def _get_rss(self, url: str) -> ET.Element:
        request = urllib.request.Request(
            url,
            headers={
                "Accept": "application/rss+xml, application/xml, text/xml",
                "User-Agent": "final-project-api",
            },
        )
        try:
            body = open_bytes(request, timeout=self._timeout)
        except urllib.error.HTTPError as exc:
            raise NewsLookupError(f"News provider returned HTTP {exc.code}.") from exc
        except urllib.error.URLError as exc:
            raise NewsLookupError("News provider is unreachable.") from exc
        try:
            return ET.fromstring(body)
        except ET.ParseError as exc:
            raise NewsLookupError("News provider returned invalid RSS.") from exc


default_news_connector: NewsConnector = GoogleNewsRssConnector()
