"""Four-agent debate orchestration for one selected asset (temporary round count: 1)."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from typing import Any, Literal

from api.llm import LlmClient, LlmError

Role = Literal["bullish", "bearish", "trader", "risk_management"]
TurnKind = Literal["opening", "rebuttal", "synthesis", "review"]
Action = Literal["buy", "hold", "sell"]

DEBATE_ROUNDS = 1
DISCLAIMER = (
    "Educational decision-support only. Not financial advice. "
    "No live orders and no real funds."
)

_JSON_FENCE = re.compile(r"```(?:json)?\s*(\{.*?\})\s*```", re.DOTALL)


@dataclass(frozen=True)
class AnalysisContext:
    symbol: str
    price_usd: float | None = None
    change_24h_percent: float | None = None
    votes_up_percent: float | None = None
    votes_down_percent: float | None = None
    headlines: tuple[str, ...] = ()
    onchain_lines: tuple[str, ...] = ()
    market_error: str | None = None
    sentiment_error: str | None = None
    news_error: str | None = None
    onchain_error: str | None = None


@dataclass(frozen=True)
class DebateTurn:
    role: Role
    kind: TurnKind
    round: int
    content: str


@dataclass(frozen=True)
class Recommendation:
    action: Action
    rationale: str
    bullish_points: list[str]
    bearish_points: list[str]
    position_size_percent: float | None
    stop_loss_percent: float | None
    take_profit_percent: float | None
    risk_to_reward: float | None
    risk_notes: str
    disclaimer: str = DISCLAIMER


@dataclass(frozen=True)
class DebateResult:
    symbol: str
    rounds: int
    transcript: list[DebateTurn]
    recommendation: Recommendation


def _context_block(ctx: AnalysisContext) -> str:
    lines = [f"Asset: {ctx.symbol}"]
    if ctx.price_usd is not None:
        change = (
            f", 24h change {ctx.change_24h_percent:.2f}%"
            if ctx.change_24h_percent is not None
            else ""
        )
        lines.append(f"Spot USD: {ctx.price_usd}{change}")
    elif ctx.market_error:
        lines.append(f"Market data unavailable: {ctx.market_error}")
    if ctx.votes_up_percent is not None and ctx.votes_down_percent is not None:
        lines.append(
            "Community sentiment votes: "
            f"up {ctx.votes_up_percent:.1f}%, down {ctx.votes_down_percent:.1f}%"
        )
    elif ctx.sentiment_error:
        lines.append(f"Sentiment unavailable: {ctx.sentiment_error}")
    if ctx.headlines:
        lines.append("Recent headlines:")
        lines.extend(f"- {title}" for title in ctx.headlines)
    elif ctx.news_error:
        lines.append(f"News unavailable: {ctx.news_error}")
    else:
        lines.append("No recent headlines.")
    if ctx.onchain_lines:
        lines.append("On-chain:")
        lines.extend(f"- {line}" for line in ctx.onchain_lines)
    elif ctx.onchain_error:
        lines.append(f"On-chain unavailable: {ctx.onchain_error}")
    return "\n".join(lines)


def _transcript_text(turns: list[DebateTurn]) -> str:
    parts: list[str] = []
    for turn in turns:
        parts.append(f"[{turn.role}/{turn.kind}/round {turn.round}]\n{turn.content}")
    return "\n\n".join(parts)


def _extract_json(text: str) -> dict[str, Any]:
    stripped = text.strip()
    fenced = _JSON_FENCE.search(stripped)
    if fenced:
        stripped = fenced.group(1)
    else:
        start = stripped.find("{")
        end = stripped.rfind("}")
        if start >= 0 and end > start:
            stripped = stripped[start : end + 1]
    try:
        data = json.loads(stripped)
    except json.JSONDecodeError as exc:
        raise LlmError("Agent returned invalid JSON.") from exc
    if not isinstance(data, dict):
        raise LlmError("Agent JSON must be an object.")
    return data


def _as_action(value: Any) -> Action:
    if isinstance(value, str):
        normalized = value.strip().lower()
        if normalized in ("buy", "hold", "sell"):
            return normalized  # type: ignore[return-value]
    raise LlmError("Agent returned an invalid action.")


def _as_str_list(value: Any) -> list[str]:
    if value is None:
        return []
    if not isinstance(value, list):
        raise LlmError("Agent returned invalid points list.")
    return [str(item).strip() for item in value if str(item).strip()]


def _as_optional_float(value: Any) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError) as exc:
        raise LlmError("Agent returned an invalid number.") from exc


def run_debate(llm: LlmClient, ctx: AnalysisContext) -> DebateResult:
    """Run one debate round, then trader synthesis and risk-management review."""
    context = _context_block(ctx)
    turns: list[DebateTurn] = []

    bullish_opening = llm.complete(
        system=(
            "You are the bullish agent in an educational cryptocurrency analysis. "
            "Argue the case FOR the asset using only the supplied context. "
            "Be concise (under 180 words). Do not give live trading instructions. "
            "Do not claim certainty or guaranteed profit."
        ),
        user=f"Write the bullish opening case.\n\n{context}",
    )
    turns.append(
        DebateTurn(role="bullish", kind="opening", round=1, content=bullish_opening)
    )

    bearish_opening = llm.complete(
        system=(
            "You are the bearish agent in an educational cryptocurrency analysis. "
            "Argue the case AGAINST the asset using only the supplied context. "
            "Be concise (under 180 words). Do not give live trading instructions. "
            "Do not claim certainty or guaranteed profit."
        ),
        user=(
            f"Write the bearish opening case.\n\n{context}\n\n"
            f"Bullish opening so far:\n{bullish_opening}"
        ),
    )
    turns.append(
        DebateTurn(role="bearish", kind="opening", round=1, content=bearish_opening)
    )

    bullish_rebuttal = llm.complete(
        system=(
            "You are the bullish agent. Rebut the bearish opening. "
            "Stay under 150 words. Educational only; no live orders."
        ),
        user=(
            f"{context}\n\nYour opening:\n{bullish_opening}\n\n"
            f"Bearish opening:\n{bearish_opening}\n\nWrite your rebuttal."
        ),
    )
    turns.append(
        DebateTurn(role="bullish", kind="rebuttal", round=1, content=bullish_rebuttal)
    )

    bearish_rebuttal = llm.complete(
        system=(
            "You are the bearish agent. Rebut the bullish case and rebuttal. "
            "Stay under 150 words. Educational only; no live orders."
        ),
        user=(
            f"{context}\n\nDebate so far:\n{_transcript_text(turns)}\n\n"
            "Write your rebuttal."
        ),
    )
    turns.append(
        DebateTurn(role="bearish", kind="rebuttal", round=1, content=bearish_rebuttal)
    )

    trader_raw = llm.complete(
        system=(
            "You are the trader agent. After a closed bullish/bearish debate, "
            "propose one educational decision. Respond with JSON only, no markdown: "
            '{"action":"buy"|"hold"|"sell","rationale":"string",'
            '"bullish_points":["string"],"bearish_points":["string"]}. '
            "This is not financial advice and must not imply live trading."
        ),
        user=(
            f"{context}\n\nClosed debate transcript:\n{_transcript_text(turns)}\n\n"
            "Return the JSON proposal."
        ),
    )
    trader = _extract_json(trader_raw)
    trader_action = _as_action(trader.get("action"))
    trader_rationale = str(trader.get("rationale", "")).strip()
    if not trader_rationale:
        raise LlmError("Trader agent returned an empty rationale.")
    bullish_points = _as_str_list(trader.get("bullish_points"))
    bearish_points = _as_str_list(trader.get("bearish_points"))
    trader_summary = json.dumps(
        {
            "action": trader_action,
            "rationale": trader_rationale,
            "bullish_points": bullish_points,
            "bearish_points": bearish_points,
        },
        ensure_ascii=True,
    )
    turns.append(
        DebateTurn(role="trader", kind="synthesis", round=1, content=trader_summary)
    )

    risk_raw = llm.complete(
        system=(
            "You are the risk-management agent. Review the trader proposal and "
            "may constrain it. Respond with JSON only, no markdown: "
            '{"action":"buy"|"hold"|"sell","rationale":"string",'
            '"position_size_percent":number|null,'
            '"stop_loss_percent":number|null,'
            '"take_profit_percent":number|null,'
            '"risk_to_reward":number|null,'
            '"risk_notes":"string"}. '
            "Prefer smaller size and clearer stops when uncertain. "
            "Educational simulation only; no live orders."
        ),
        user=(
            f"{context}\n\nTranscript:\n{_transcript_text(turns)}\n\n"
            f"Trader proposal JSON:\n{trader_summary}\n\n"
            "Return the reviewed JSON recommendation."
        ),
    )
    risk = _extract_json(risk_raw)
    recommendation = Recommendation(
        action=_as_action(risk.get("action")),
        rationale=str(risk.get("rationale", "")).strip() or trader_rationale,
        bullish_points=bullish_points,
        bearish_points=bearish_points,
        position_size_percent=_as_optional_float(risk.get("position_size_percent")),
        stop_loss_percent=_as_optional_float(risk.get("stop_loss_percent")),
        take_profit_percent=_as_optional_float(risk.get("take_profit_percent")),
        risk_to_reward=_as_optional_float(risk.get("risk_to_reward")),
        risk_notes=str(risk.get("risk_notes", "")).strip(),
    )
    if not recommendation.rationale:
        raise LlmError("Risk-management agent returned an empty rationale.")
    risk_summary = json.dumps(
        {
            "action": recommendation.action,
            "rationale": recommendation.rationale,
            "position_size_percent": recommendation.position_size_percent,
            "stop_loss_percent": recommendation.stop_loss_percent,
            "take_profit_percent": recommendation.take_profit_percent,
            "risk_to_reward": recommendation.risk_to_reward,
            "risk_notes": recommendation.risk_notes,
        },
        ensure_ascii=True,
    )
    turns.append(
        DebateTurn(role="risk_management", kind="review", round=1, content=risk_summary)
    )

    return DebateResult(
        symbol=ctx.symbol.upper(),
        rounds=DEBATE_ROUNDS,
        transcript=turns,
        recommendation=recommendation,
    )
