"""Run and return a multi-agent analysis for the selected asset."""

from __future__ import annotations

import json
from datetime import datetime

import psycopg
from fastapi import APIRouter, HTTPException
from psycopg.types.json import Jsonb
from pydantic import BaseModel

from api.auth import UserId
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
from api.debate import AnalysisContext, DebateResult, Recommendation, run_debate
from api.gates import live_news, live_onchain, live_price, live_sentiment, llm_for_user
from api.llm import LlmClient, LlmError, default_llm_client

router = APIRouter(tags=["analysis"])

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


class AnalysisOut(BaseModel):
    id: int | None = None
    symbol: str
    rounds: int
    transcript: list[DebateTurnOut]
    recommendation: RecommendationOut
    created_at: datetime | None = None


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


def _gather_context(symbol: str) -> AnalysisContext:
    price_usd: float | None = None
    change_24h_percent: float | None = None
    market_error: str | None = None
    try:
        quote = live_price(_price_connector).fetch_quote(symbol)
        price_usd = quote.price_usd
        change_24h_percent = quote.change_24h_percent
    except PriceLookupError as exc:
        market_error = str(exc)

    headlines: list[str] = []
    news_error: str | None = None
    try:
        for item in live_news(_news_connector).fetch_news(symbol):
            headlines.append(item.title)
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

    return AnalysisContext(
        symbol=symbol.upper(),
        price_usd=price_usd,
        change_24h_percent=change_24h_percent,
        votes_up_percent=votes_up_percent,
        votes_down_percent=votes_down_percent,
        headlines=tuple(headlines),
        onchain_lines=onchain_lines,
        market_error=market_error,
        sentiment_error=sentiment_error,
        news_error=news_error,
        onchain_error=onchain_error,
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


def _to_out(
    result: DebateResult,
    *,
    analysis_id: int | None = None,
    created_at: datetime | None = None,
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
        created_at=row["created_at"],
    )


def _persist_analysis(user_id: int, result: DebateResult) -> tuple[int, datetime]:
    rec = result.recommendation
    try:
        with connect() as conn:
            row = conn.execute(
                """
                INSERT INTO analysis_run (
                    user_id, symbol, rounds, transcript,
                    action, rationale, bullish_points, bearish_points,
                    position_size_percent, stop_loss_percent, take_profit_percent,
                    risk_to_reward, risk_notes, disclaimer
                )
                VALUES (
                    %s, %s, %s, %s,
                    %s, %s, %s, %s,
                    %s, %s, %s,
                    %s, %s, %s
                )
                RETURNING id, created_at
                """,
                (
                    user_id,
                    result.symbol,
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
                ),
            ).fetchone()
            conn.commit()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The journal store is unavailable.",
        ) from None
    if row is None:
        raise HTTPException(status_code=500, detail="The analysis was not saved.")
    return int(row["id"]), row["created_at"]


@router.post("/analysis/selected", status_code=201)
def run_selected_analysis(user_id: UserId) -> AnalysisOut:
    symbol = _selected_symbol(user_id)
    ctx = _gather_context(symbol)
    try:
        if _llm_client is default_llm_client:
            client = llm_for_user(user_id)
        else:
            client = _llm_client
        result = run_debate(client, ctx)
    except LlmError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from None
    analysis_id, created_at = _persist_analysis(user_id, result)
    _latest[user_id] = result
    return _to_out(result, analysis_id=analysis_id, created_at=created_at)


@router.get("/analysis/selected")
def get_selected_analysis(user_id: UserId) -> AnalysisOut:
    latest = get_latest_analysis(user_id)
    if latest is None:
        raise HTTPException(
            status_code=404,
            detail="No analysis has been run yet. Run a debate first.",
        )
    selected = _selected_symbol(user_id)
    if latest.symbol != selected.upper():
        raise HTTPException(
            status_code=404,
            detail=(
                f"Latest analysis is for {latest.symbol}, but {selected} "
                "is selected. Run a new debate."
            ),
        )
    return _to_out(latest)
