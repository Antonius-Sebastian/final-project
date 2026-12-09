from fastapi import FastAPI

from api.env_file import load_env_file

load_env_file()

from api.analysis import router as analysis_router  # noqa: E402
from api.backtest import router as backtest_router  # noqa: E402
from api.context import router as context_router  # noqa: E402
from api.journal import router as journal_router  # noqa: E402
from api.market import router as market_router  # noqa: E402
from api.paper_trades import router as paper_trades_router  # noqa: E402
from api.watchlist import router as watchlist_router  # noqa: E402

app = FastAPI(title="API")
app.include_router(watchlist_router)
app.include_router(market_router)
app.include_router(context_router)
app.include_router(analysis_router)
app.include_router(paper_trades_router)
app.include_router(journal_router)
app.include_router(backtest_router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
