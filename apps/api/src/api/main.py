from fastapi import FastAPI, Request

from api.env_file import load_env_file

load_env_file()

from api.admin import router as admin_router  # noqa: E402
from api.analysis import router as analysis_router  # noqa: E402
from api.auth import router as auth_router  # noqa: E402
from api.backtest import router as backtest_router  # noqa: E402
from api.context import router as context_router  # noqa: E402
from api.journal import router as journal_router  # noqa: E402
from api.market import router as market_router  # noqa: E402
from api.paper_trades import router as paper_trades_router  # noqa: E402
from api.watchlist import router as watchlist_router  # noqa: E402

app = FastAPI(title="API")


@app.middleware("http")
async def private_responses(request: Request, call_next):
    response = await call_next(request)
    if request.url.path != "/health":
        response.headers["Cache-Control"] = "no-store"
    return response


app.include_router(auth_router)
app.include_router(admin_router)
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
