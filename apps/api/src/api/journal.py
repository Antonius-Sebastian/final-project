"""Decision journal: past analyses, recommendations, and paper trades."""

from __future__ import annotations

import psycopg
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from api.analysis import AnalysisOut, analysis_row_to_out
from api.db import LOCAL_USER_ID, connect
from api.paper_trades import PaperTradeOut, list_paper_trades

router = APIRouter(tags=["journal"])


class JournalOut(BaseModel):
    analyses: list[AnalysisOut]
    cash_usd: float
    paper_trades: list[PaperTradeOut]


@router.get("/journal")
def get_journal() -> JournalOut:
    try:
        with connect() as conn:
            analysis_rows = conn.execute(
                """
                SELECT
                    id, symbol, rounds, transcript,
                    action, rationale, bullish_points, bearish_points,
                    position_size_percent, stop_loss_percent, take_profit_percent,
                    risk_to_reward, risk_notes, disclaimer, created_at
                FROM analysis_run
                WHERE user_id = %s
                ORDER BY id DESC
                """,
                (LOCAL_USER_ID,),
            ).fetchall()
            conn.commit()
    except psycopg.OperationalError:
        raise HTTPException(
            status_code=503,
            detail="The journal store is unavailable.",
        ) from None

    paper = list_paper_trades()
    return JournalOut(
        analyses=[analysis_row_to_out(row) for row in analysis_rows],
        cash_usd=paper.cash_usd,
        paper_trades=paper.trades,
    )
