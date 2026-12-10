"""Run and return a multi-agent analysis for the selected asset."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import psycopg
from fastapi import APIRouter, BackgroundTasks, HTTPException
from psycopg.types.json import Jsonb
from pydantic import BaseModel

from api.auth import UserId, user_language
from api.connectors.news import (
    NewsConnector,
    NewsLookupError,
    default_news_connector,
)
from api.connectors.onchain import (
    OnChainConnector,
    OnChainLookupError,
    default_onchain_connector,
)
from api.connectors.price import (
    PriceConnector,
    PriceLookupError,
    default_price_connector,
)
from api.connectors.sentiment import (
    SentimentConnector,
    SentimentLookupError,
    default_sentiment_connector,
)
from api.db import connect
from api.debate import (
    DISCLAIMER,
    AnalysisContext,
    ContextNews,
    DebateResult,
    DebateTurn,
    Recommendation,
    next_turn,
    result_from_turns,
)
from api.gates import live_news, live_onchain, live_price, live_sentiment, llm_for_user
from api.llm import LlmClient, LlmError, default_llm_client
from api.technical import load_technical, technical_lines

router = APIRouter(tags=["analysis"])

_STALE_AFTER = timedelta(seconds=90)

_llm_client: LlmClient = default_llm_client
_price_connector: PriceConnector = default_price_connector
_news_connector: NewsConnector = default_news_connector
_sentiment_connector: SentimentConnector = default_sentiment_connector
_onchain_connector: OnChainConnector = default_onchain_connector
_latest: dict[int, DebateResult] = {}


def set_llm_client(client: LlmClient) -> None:
    global _llm_client
    _llm_client = client


def set_analysis_price_connector(connector: PriceConnector) -> None:
    global _price_connector
    _price_connector = connector


def set_analysis_news_connector(connector: NewsConnector) -> None:
    global _news_connector
    _news_connector = connector


def set_analysis_sentiment_connector(connector: SentimentConnector) -> None:
    global _sentiment_connector
    _sentiment_connector = connector


def set_analysis_onchain_connector(connector: OnChainConnector) -> None:
    global _onchain_connector
    _onchain_connector = connector


def reset_latest_analysis() -> None:
    """Kept so existing tests can call it. Persistence is the source of truth."""
    _latest.clear()


def get_latest_analysis(user_id: int) -> DebateResult | None:
    return _latest.get(user_id)


class DebateTurnOut(BaseModel):
    role: str
    kind: str
    round: int
    content: str


class RecommendationOut(BaseModel):
    action: str
    rationale: str
    bullish_points: list[str]
    bearish_points: list[str]
    position_size_percent: float | None
    stop_loss_percent: float | None
    take_profit_percent: float | None
    risk_to_reward: float | None
    risk_notes: str
    disclaimer: str


class AnalysisContextOut(BaseModel):
    price_usd: float | None = None
    change_24h_percent: float | None = None
    votes_up_percent: float | None = None
    votes_down_percent: float | None = None
    headlines: list[dict[str, str | None]]
    onchain: list[str]
    technical: list[str] = []
    market_error: str | None = None
    sentiment_error: str | None = None
    news_error: str | None = None
    onchain_error: str | None = None
    technical_error: str | None = None


class AnalysisOut(BaseModel):
    id: int | None = None
    symbol: str
    rounds: int
    transcript: list[DebateTurnOut]
    recommendation: RecommendationOut
    trader_action: str | None = None
    trader_rationale: str | None = None
    context: AnalysisContextOut | None = None
    created_at: datetime | None = None


@dataclass(frozen=True)
class StoredAnalysis:
    id: int
    symbol: str
    action: str
    rationale: str
    position_size_percent: float | None
    stop_loss_percent: float | None
    take_profit_percent: float | None


def _selected_symbol(user_id: int) -> str:
    try:
        with connect() as conn:
            row = conn.execute(
                """
                SELECT symbol
                FROM asset
                WHERE user_id = %s AND selected = true
                """,
                (user_id,),
            ).fetchone()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The watchlist store is unavailable.",
        ) from None
    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Select an asset on the watchlist first.",
        )
    return str(row["symbol"])


def _gather_context(symbol: str, user_id: int) -> AnalysisContext:
    price_usd: float | None = None
    change_24h_percent: float | None = None
    market_error: str | None = None
    try:
        quote = live_price(_price_connector).fetch_quote(symbol)
        price_usd = quote.price_usd
        change_24h_percent = quote.change_24h_percent
    except PriceLookupError as exc:
        market_error = str(exc)

    news: list[ContextNews] = []
    news_error: str | None = None
    try:
        language = user_language(user_id)
        for item in live_news(_news_connector).fetch_news(symbol, language=language):
            published = (
                item.published_at.isoformat() if item.published_at is not None else None
            )
            news.append(
                ContextNews(
                    title=item.title,
                    url=item.url,
                    source=item.source,
                    published_at=published,
                )
            )
    except NewsLookupError as exc:
        news_error = str(exc)

    votes_up_percent: float | None = None
    votes_down_percent: float | None = None
    sentiment_error: str | None = None
    try:
        snapshot = live_sentiment(_sentiment_connector).fetch_sentiment(symbol)
        votes_up_percent = snapshot.votes_up_percent
        votes_down_percent = snapshot.votes_down_percent
    except SentimentLookupError as exc:
        sentiment_error = str(exc)

    onchain_lines: tuple[str, ...] = ()
    onchain_error: str | None = None
    try:
        snapshot = live_onchain(_onchain_connector).fetch_onchain(symbol)
        parts = [f"{metric.label} {metric.value:.0f}" for metric in snapshot.metrics]
        onchain_lines = (
            f"{'; '.join(parts)} as of {snapshot.as_of.date().isoformat()}",
        )
    except OnChainLookupError as exc:
        onchain_error = str(exc)

    technical = load_technical(symbol, price_usd)

    return AnalysisContext(
        symbol=symbol.upper(),
        price_usd=price_usd,
        change_24h_percent=change_24h_percent,
        votes_up_percent=votes_up_percent,
        votes_down_percent=votes_down_percent,
        news=tuple(news),
        onchain_lines=onchain_lines,
        technical_lines=technical_lines(technical),
        market_error=market_error,
        sentiment_error=sentiment_error,
        news_error=news_error,
        onchain_error=onchain_error,
        technical_error=technical.error,
    )


def _transcript_payload(result: DebateResult) -> list[dict[str, object]]:
    return [
        {
            "role": turn.role,
            "kind": turn.kind,
            "round": turn.round,
            "content": turn.content,
        }
        for turn in result.transcript
    ]


def context_payload(ctx: AnalysisContext) -> dict[str, object]:
    return {
        "price_usd": ctx.price_usd,
        "change_24h_percent": ctx.change_24h_percent,
        "votes_up_percent": ctx.votes_up_percent,
        "votes_down_percent": ctx.votes_down_percent,
        "headlines": [
            {
                "title": item.title,
                "url": item.url,
                "source": item.source,
                "published_at": item.published_at,
            }
            for item in ctx.news
        ],
        "onchain": list(ctx.onchain_lines),
        "market_error": ctx.market_error,
        "sentiment_error": ctx.sentiment_error,
        "news_error": ctx.news_error,
        "onchain_error": ctx.onchain_error,
        "technical": list(ctx.technical_lines),
        "technical_error": ctx.technical_error,
    }


def _context_out(raw: object) -> AnalysisContextOut | None:
    if raw is None:
        return None
    if isinstance(raw, str):
        raw = json.loads(raw)
    if not isinstance(raw, dict):
        return None
    headlines = raw.get("headlines")
    onchain = raw.get("onchain")
    return AnalysisContextOut(
        price_usd=raw.get("price_usd"),
        change_24h_percent=raw.get("change_24h_percent"),
        votes_up_percent=raw.get("votes_up_percent"),
        votes_down_percent=raw.get("votes_down_percent"),
        headlines=list(headlines) if isinstance(headlines, list) else [],
        onchain=[str(line) for line in onchain] if isinstance(onchain, list) else [],
        technical=(
            [str(line) for line in raw["technical"]]
            if isinstance(raw.get("technical"), list)
            else []
        ),
        market_error=raw.get("market_error"),
        sentiment_error=raw.get("sentiment_error"),
        news_error=raw.get("news_error"),
        onchain_error=raw.get("onchain_error"),
        technical_error=raw.get("technical_error"),
    )


def _to_out(
    result: DebateResult,
    *,
    analysis_id: int | None = None,
    created_at: datetime | None = None,
    context: AnalysisContext | None = None,
) -> AnalysisOut:
    rec: Recommendation = result.recommendation
    return AnalysisOut(
        id=analysis_id,
        symbol=result.symbol,
        rounds=result.rounds,
        transcript=[
            DebateTurnOut(
                role=turn.role,
                kind=turn.kind,
                round=turn.round,
                content=turn.content,
            )
            for turn in result.transcript
        ],
        recommendation=RecommendationOut(
            action=rec.action,
            rationale=rec.rationale,
            bullish_points=rec.bullish_points,
            bearish_points=rec.bearish_points,
            position_size_percent=rec.position_size_percent,
            stop_loss_percent=rec.stop_loss_percent,
            take_profit_percent=rec.take_profit_percent,
            risk_to_reward=rec.risk_to_reward,
            risk_notes=rec.risk_notes,
            disclaimer=rec.disclaimer,
        ),
        trader_action=result.trader_action,
        trader_rationale=result.trader_rationale,
        context=_context_out(context_payload(context)) if context is not None else None,
        created_at=created_at,
    )


def analysis_row_to_out(row: dict) -> AnalysisOut:
    transcript_raw = row["transcript"]
    if isinstance(transcript_raw, str):
        transcript_raw = json.loads(transcript_raw)
    bullish = row["bullish_points"]
    bearish = row["bearish_points"]
    if isinstance(bullish, str):
        bullish = json.loads(bullish)
    if isinstance(bearish, str):
        bearish = json.loads(bearish)
    return AnalysisOut(
        id=row["id"],
        symbol=row["symbol"],
        rounds=row["rounds"],
        transcript=[
            DebateTurnOut(
                role=turn["role"],
                kind=turn["kind"],
                round=turn["round"],
                content=turn["content"],
            )
            for turn in transcript_raw
        ],
        recommendation=RecommendationOut(
            action=row["action"],
            rationale=row["rationale"],
            bullish_points=list(bullish),
            bearish_points=list(bearish),
            position_size_percent=row["position_size_percent"],
            stop_loss_percent=row["stop_loss_percent"],
            take_profit_percent=row["take_profit_percent"],
            risk_to_reward=row["risk_to_reward"],
            risk_notes=row["risk_notes"],
            disclaimer=row["disclaimer"],
        ),
        trader_action=row.get("trader_action"),
        trader_rationale=row.get("trader_rationale"),
        context=_context_out(row.get("context")),
        created_at=row["created_at"],
    )


class DebateProgressOut(BaseModel):
    id: int
    symbol: str
    status: str
    transcript: list[DebateTurnOut]
    error: str | None
    updated_at: datetime


def _aware(moment: datetime) -> datetime:
    if moment.tzinfo is None:
        return moment.replace(tzinfo=UTC)
    return moment.astimezone(UTC)


def _is_stale(row: dict) -> bool:
    moment = row.get("updated_at") or row["created_at"]
    return datetime.now(UTC) - _aware(moment) > _STALE_AFTER


def _turns_from_raw(raw: object) -> list[DebateTurn]:
    if isinstance(raw, str):
        raw = json.loads(raw)
    if not isinstance(raw, list):
        return []
    return [
        DebateTurn(
            role=turn["role"],
            kind=turn["kind"],
            round=int(turn["round"]),
            content=str(turn["content"]),
        )
        for turn in raw
        if isinstance(turn, dict)
    ]


def _context_from_payload(symbol: str, raw: object) -> AnalysisContext | None:
    if isinstance(raw, str):
        raw = json.loads(raw)
    if not isinstance(raw, dict):
        return None
    news: list[ContextNews] = []
    for item in raw.get("headlines") or []:
        if not isinstance(item, dict):
            continue
        news.append(
            ContextNews(
                title=str(item.get("title") or ""),
                url=str(item.get("url") or ""),
                source=item.get("source"),
                published_at=item.get("published_at"),
            )
        )
    technical = raw.get("technical") or []
    onchain = raw.get("onchain") or []
    return AnalysisContext(
        symbol=symbol.upper(),
        price_usd=raw.get("price_usd"),
        change_24h_percent=raw.get("change_24h_percent"),
        votes_up_percent=raw.get("votes_up_percent"),
        votes_down_percent=raw.get("votes_down_percent"),
        news=tuple(news),
        onchain_lines=tuple(str(line) for line in onchain),
        technical_lines=tuple(str(line) for line in technical),
        market_error=raw.get("market_error"),
        sentiment_error=raw.get("sentiment_error"),
        news_error=raw.get("news_error"),
        onchain_error=raw.get("onchain_error"),
        technical_error=raw.get("technical_error"),
    )


def _progress_out(row: dict) -> DebateProgressOut:
    updated = row.get("updated_at") or row["created_at"]
    return DebateProgressOut(
        id=int(row["id"]),
        symbol=str(row["symbol"]),
        status=str(row["status"]),
        transcript=[
            DebateTurnOut(
                role=turn.role,
                kind=turn.kind,
                round=turn.round,
                content=turn.content,
            )
            for turn in _turns_from_raw(row["transcript"])
        ],
        error=row.get("error"),
        updated_at=updated,
    )


def _newest_analysis(user_id: int, symbol: str) -> dict | None:
    with connect() as conn:
        return conn.execute(
            """
            SELECT
                id, symbol, transcript, context, status, error,
                created_at, updated_at
            FROM analysis_run
            WHERE user_id = %s AND symbol = %s
            ORDER BY id DESC
            LIMIT 1
            """,
            (user_id, symbol.upper()),
        ).fetchone()


def _reload_analysis(analysis_id: int) -> dict:
    with connect() as conn:
        row = conn.execute(
            """
            SELECT
                id, symbol, transcript, context, status, error,
                created_at, updated_at
            FROM analysis_run
            WHERE id = %s
            """,
            (analysis_id,),
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=500, detail="The analysis was not saved.")
    return row


def _insert_running(user_id: int, symbol: str) -> int:
    with connect() as conn:
        row = conn.execute(
            """
            INSERT INTO analysis_run (
                user_id, symbol, rounds, transcript,
                action, rationale, bullish_points, bearish_points,
                risk_notes, disclaimer, status
            )
            VALUES (%s, %s, 1, %s, '', '', %s, %s, '', %s, 'running')
            RETURNING id
            """,
            (
                user_id,
                symbol.upper(),
                Jsonb([]),
                Jsonb([]),
                Jsonb([]),
                DISCLAIMER,
            ),
        ).fetchone()
        conn.commit()
    if row is None:
        raise HTTPException(status_code=500, detail="The analysis was not saved.")
    return int(row["id"])


def _mark_failed(analysis_id: int, message: str) -> None:
    with connect() as conn:
        conn.execute(
            """
            UPDATE analysis_run
            SET status = 'failed', error = %s, updated_at = now()
            WHERE id = %s AND status <> 'complete'
            """,
            (message, analysis_id),
        )
        conn.commit()


def _mark_running(analysis_id: int) -> None:
    with connect() as conn:
        conn.execute(
            """
            UPDATE analysis_run
            SET status = 'running', error = NULL, updated_at = now()
            WHERE id = %s AND status = 'failed'
            """,
            (analysis_id,),
        )
        conn.commit()


def _save_progress(
    analysis_id: int, turns: list[DebateTurn], ctx: AnalysisContext
) -> None:
    with connect() as conn:
        conn.execute(
            """
            UPDATE analysis_run
            SET transcript = %s, context = %s, updated_at = now()
            WHERE id = %s AND status = 'running'
            """,
            (
                Jsonb(_transcript_payload_turns(turns)),
                Jsonb(context_payload(ctx)),
                analysis_id,
            ),
        )
        conn.commit()


def _transcript_payload_turns(turns: list[DebateTurn]) -> list[dict[str, object]]:
    return [
        {
            "role": turn.role,
            "kind": turn.kind,
            "round": turn.round,
            "content": turn.content,
        }
        for turn in turns
    ]


def _save_complete(
    analysis_id: int, result: DebateResult, ctx: AnalysisContext
) -> None:
    rec = result.recommendation
    with connect() as conn:
        conn.execute(
            """
            UPDATE analysis_run
            SET rounds = %s, transcript = %s,
                action = %s, rationale = %s,
                bullish_points = %s, bearish_points = %s,
                position_size_percent = %s, stop_loss_percent = %s,
                take_profit_percent = %s, risk_to_reward = %s,
                risk_notes = %s, disclaimer = %s,
                context = %s, trader_action = %s, trader_rationale = %s,
                status = 'complete', error = NULL, updated_at = now()
            WHERE id = %s
            """,
            (
                result.rounds,
                Jsonb(_transcript_payload(result)),
                rec.action,
                rec.rationale,
                Jsonb(rec.bullish_points),
                Jsonb(rec.bearish_points),
                rec.position_size_percent,
                rec.stop_loss_percent,
                rec.take_profit_percent,
                rec.risk_to_reward,
                rec.risk_notes,
                rec.disclaimer,
                Jsonb(context_payload(ctx)),
                result.trader_action,
                result.trader_rationale,
                analysis_id,
            ),
        )
        conn.commit()


def continue_debate(user_id: int, analysis_id: int) -> None:
    """Advance a running debate, persisting each finished turn."""
    try:
        row = _reload_analysis(analysis_id)
        if row["status"] != "running":
            return
        ctx = _context_from_payload(str(row["symbol"]), row.get("context"))
        if ctx is None:
            ctx = _gather_context(str(row["symbol"]), user_id)
        turns = _turns_from_raw(row["transcript"])
        if _llm_client is default_llm_client:
            client = llm_for_user(user_id)
        else:
            client = _llm_client
        while len(turns) < 6:
            turns.append(next_turn(client, ctx, turns))
            _save_progress(analysis_id, turns, ctx)
        _save_complete(analysis_id, result_from_turns(ctx, turns), ctx)
    except LlmError as exc:
        _mark_failed(analysis_id, str(exc))
    except Exception:
        _mark_failed(analysis_id, "The debate did not finish. Try again.")


@router.post("/analysis/selected", status_code=202)
def run_selected_analysis(
    user_id: UserId,
    background: BackgroundTasks,
    restart: bool = False,
) -> DebateProgressOut:
    symbol = _selected_symbol(user_id).upper()
    try:
        row = _newest_analysis(user_id, symbol)
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The journal store is unavailable.",
        ) from None
    if row is not None and row["status"] == "running" and _is_stale(row):
        _mark_failed(int(row["id"]), "The debate stopped before it finished.")
        row = _reload_analysis(int(row["id"]))
    if row is not None and row["status"] == "running" and not restart:
        return _progress_out(row)
    if restart and row is not None and row["status"] == "running":
        _mark_failed(int(row["id"]), "The debate was started over.")
        row = _reload_analysis(int(row["id"]))
    if row is not None and row["status"] == "failed" and not restart:
        _mark_running(int(row["id"]))
        background.add_task(continue_debate, user_id, int(row["id"]))
        return _progress_out(_reload_analysis(int(row["id"])))
    analysis_id = _insert_running(user_id, symbol)
    background.add_task(continue_debate, user_id, analysis_id)
    return _progress_out(_reload_analysis(analysis_id))


@router.get("/analysis/selected/progress")
def get_selected_progress(user_id: UserId) -> DebateProgressOut:
    symbol = _selected_symbol(user_id)
    try:
        row = _newest_analysis(user_id, symbol)
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The journal store is unavailable.",
        ) from None
    if row is None:
        raise HTTPException(
            status_code=404,
            detail=f"No debate has been started for {symbol}.",
        )
    return _progress_out(row)


def load_completed_analysis(user_id: int, symbol: str) -> AnalysisOut | None:
    try:
        with connect() as conn:
            row = conn.execute(
                """
                SELECT
                    id, symbol, rounds, transcript,
                    action, rationale, bullish_points, bearish_points,
                    position_size_percent, stop_loss_percent, take_profit_percent,
                    risk_to_reward, risk_notes, disclaimer,
                    context, trader_action, trader_rationale, created_at
                FROM analysis_run
                WHERE user_id = %s AND symbol = %s AND status = 'complete'
                ORDER BY id DESC
                LIMIT 1
                """,
                (user_id, symbol.upper()),
            ).fetchone()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The journal store is unavailable.",
        ) from None
    if row is None:
        return None
    return analysis_row_to_out(row)


def load_stored_analysis(user_id: int, symbol: str) -> StoredAnalysis | None:
    try:
        with connect() as conn:
            row = conn.execute(
                """
                SELECT
                    id, symbol, action, rationale,
                    position_size_percent, stop_loss_percent, take_profit_percent
                FROM analysis_run
                WHERE user_id = %s AND symbol = %s AND status = 'complete'
                ORDER BY id DESC
                LIMIT 1
                """,
                (user_id, symbol.upper()),
            ).fetchone()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The journal store is unavailable.",
        ) from None
    if row is None:
        return None
    return StoredAnalysis(
        id=int(row["id"]),
        symbol=str(row["symbol"]),
        action=str(row["action"]),
        rationale=str(row["rationale"]),
        position_size_percent=(
            None
            if row["position_size_percent"] is None
            else float(row["position_size_percent"])
        ),
        stop_loss_percent=(
            None
            if row["stop_loss_percent"] is None
            else float(row["stop_loss_percent"])
        ),
        take_profit_percent=(
            None
            if row["take_profit_percent"] is None
            else float(row["take_profit_percent"])
        ),
    )


@router.get("/analysis/selected")
def get_selected_analysis(user_id: UserId) -> AnalysisOut:
    selected = _selected_symbol(user_id)
    latest = load_completed_analysis(user_id, selected)
    if latest is None:
        raise HTTPException(
            status_code=404,
            detail=f"No completed analysis for {selected}. Run a debate first.",
        )
    return latest
