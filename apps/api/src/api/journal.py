"""Decision journal: past analyses, recommendations, and paper trades."""

from __future__ import annotations

import psycopg
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from api.analysis import AnalysisOut, analysis_row_to_out
from api.auth import UserId
from api.db import connect
from api.paper_trades import PaperTradeOut, list_paper_trades

router = APIRouter(tags=["journal"])


class JournalOut(BaseModel):
    analyses: list[AnalysisOut]
    cash_usd: float
    paper_trades: list[PaperTradeOut]


@router.get("/journal")
def get_journal(user_id: UserId) -> JournalOut:
    try:
        with connect() as conn:
            analysis_rows = conn.execute(
                """
                SELECT
                    id, symbol, rounds, transcript,
                    action, rationale, bullish_points, bearish_points,
                    position_size_percent, stop_loss_percent, take_profit_percent,
                    risk_to_reward, risk_notes, disclaimer,
                    context, trader_action, trader_rationale, created_at
                FROM analysis_run
                WHERE user_id = %s AND status = 'complete'
                ORDER BY id DESC
                """,
                (user_id,),
            ).fetchall()
            conn.commit()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The journal store is unavailable.",
        ) from None

    paper = list_paper_trades(user_id)
    return JournalOut(
        analyses=[analysis_row_to_out(row) for row in analysis_rows],
        cash_usd=paper.cash_usd,
        paper_trades=paper.trades,
    )
