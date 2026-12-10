import json
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from api.analysis import (
    reset_latest_analysis,
    set_analysis_news_connector,
    set_analysis_onchain_connector,
    set_analysis_price_connector,
    set_analysis_sentiment_connector,
    set_llm_client,
)
from api.connectors.news import NewsItem, default_news_connector
from api.connectors.onchain import (
    OnChainLookupError,
    OnChainMetric,
    OnChainSnapshot,
    default_onchain_connector,
)
from api.connectors.price import PriceQuote, default_price_connector
from api.connectors.sentiment import SentimentSnapshot, default_sentiment_connector
from api.llm import LlmError, default_llm_client
from api.main import app
from api.technical import reset_history_connector, set_history_connector
from tests.accounts import prepare_signed_in
from tests.fakes import QuietHistory

client = TestClient(app)


class ScriptedLlm:
    def __init__(self, replies: list[str], *, error: Exception | None = None) -> None:
        self._replies = list(replies)
        self._error = error
        self.calls: list[tuple[str, str]] = []

    def complete(self, *, system: str, user: str) -> str:
        self.calls.append((system, user))
        if self._error is not None:
            raise self._error
        if not self._replies:
            raise AssertionError("Unexpected extra LLM call")
        return self._replies.pop(0)


class FixedPrice:
    def fetch_quote(self, symbol: str) -> PriceQuote:
        return PriceQuote(
            symbol=symbol.upper(),
            price_usd=100.0,
            change_24h_percent=1.5,
            as_of=datetime(2026, 12, 9, 12, 0, tzinfo=UTC),
        )


class FixedNews:
    def fetch_news(
        self, symbol: str, *, limit: int = 5, language: str = "en"
    ) -> list[NewsItem]:
        return [
            NewsItem(
                title=f"{symbol} headline",
                url="https://example.com/n",
                source="Example",
                published_at=datetime(2026, 12, 9, 9, 0, tzinfo=UTC),
            )
        ]


class FixedSentiment:
    def fetch_sentiment(self, symbol: str) -> SentimentSnapshot:
        return SentimentSnapshot(
            symbol=symbol.upper(),
            votes_up_percent=60.0,
            votes_down_percent=40.0,
            as_of=datetime(2026, 12, 9, 11, 0, tzinfo=UTC),
        )


class FixedOnChain:
    def __init__(self, error: Exception | None = None) -> None:
        self._error = error

    def fetch_onchain(self, symbol: str) -> OnChainSnapshot:
        if self._error is not None:
            raise self._error
        return OnChainSnapshot(
            symbol=symbol.upper(),
            metrics=(OnChainMetric(label="Transactions", value=12.0),),
            as_of=datetime(2026, 12, 8, tzinfo=UTC),
        )


def _scripted_replies() -> list[str]:
    return [
        "Bullish opening: strong demand and constructive structure.",
        "Bearish opening: fragile liquidity and crowded positioning.",
        "Bullish rebuttal: drawdowns look orderly versus peers.",
        "Bearish rebuttal: upside already prices in good news.",
        json.dumps(
            {
                "action": "hold",
                "rationale": "Mixed debate; wait for clearer confirmation.",
                "bullish_points": ["Demand remains firm"],
                "bearish_points": ["Liquidity looks thin"],
            }
        ),
        json.dumps(
            {
                "action": "hold",
                "rationale": "Keep flat until risk/reward improves.",
                "position_size_percent": 0,
                "stop_loss_percent": 5,
                "take_profit_percent": 10,
                "risk_to_reward": 2,
                "risk_notes": "No new size while signals conflict.",
            }
        ),
    ]


@pytest.fixture(autouse=True)
def reset_state() -> None:
    prepare_signed_in(client)
    set_llm_client(default_llm_client)
    set_analysis_price_connector(default_price_connector)
    set_analysis_news_connector(default_news_connector)
    set_analysis_sentiment_connector(default_sentiment_connector)
    set_analysis_onchain_connector(FixedOnChain())
    set_history_connector(QuietHistory())
    reset_latest_analysis()
    yield
    set_llm_client(default_llm_client)
    set_analysis_price_connector(default_price_connector)
    set_analysis_news_connector(default_news_connector)
    set_analysis_sentiment_connector(default_sentiment_connector)
    set_analysis_onchain_connector(default_onchain_connector)
    reset_history_connector()
    reset_latest_analysis()


def test_run_analysis_returns_transcript_and_recommendation() -> None:
    asset = client.post("/watchlist", json={"symbol": "BTC"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    llm = ScriptedLlm(_scripted_replies())
    set_llm_client(llm)
    set_analysis_price_connector(FixedPrice())
    set_analysis_news_connector(FixedNews())
    set_analysis_sentiment_connector(FixedSentiment())

    started = client.post("/analysis/selected")
    assert started.status_code == 202
    response = client.get("/analysis/selected")
    assert response.status_code == 200
    body = response.json()
    assert body["symbol"] == "BTC"
    assert body["rounds"] == 1
    assert [turn["role"] for turn in body["transcript"]] == [
        "bullish",
        "bearish",
        "bullish",
        "bearish",
        "trader",
        "risk_management",
    ]
    assert [turn["kind"] for turn in body["transcript"]] == [
        "opening",
        "opening",
        "rebuttal",
        "rebuttal",
        "synthesis",
        "review",
    ]
    assert body["recommendation"]["action"] == "hold"
    assert body["recommendation"]["bullish_points"] == ["Demand remains firm"]
    assert body["recommendation"]["bearish_points"] == ["Liquidity looks thin"]
    assert body["recommendation"]["position_size_percent"] == 0
    assert body["trader_action"] == "hold"
    assert body["context"]["price_usd"] == 100.0
    assert body["context"]["headlines"][0]["source"] == "Example"
    assert "Not financial advice" in body["recommendation"]["disclaimer"]
    assert len(llm.calls) == 6
    assert "BTC" in llm.calls[0][1]
    assert "Technical:" in llm.calls[0][1]
    assert "Example" in llm.calls[0][1]

    cached = client.get("/analysis/selected")
    assert cached.status_code == 200
    assert cached.json()["symbol"] == "BTC"


def test_analysis_requires_selection() -> None:
    client.post("/watchlist", json={"symbol": "ETH"})
    response = client.post("/analysis/selected")
    assert response.status_code == 404


def test_analysis_surfaces_missing_llm_key() -> None:
    asset = client.post("/watchlist", json={"symbol": "SOL"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    set_llm_client(
        ScriptedLlm(
            [],
            error=LlmError(
                "LLM_API_KEY is not set. Add it to the API environment "
                "(see apps/api/.env.example)."
            ),
        )
    )
    set_analysis_price_connector(FixedPrice())
    set_analysis_news_connector(FixedNews())
    set_analysis_sentiment_connector(FixedSentiment())

    started = client.post("/analysis/selected")
    assert started.status_code == 202
    progress = client.get("/analysis/selected/progress")
    assert progress.status_code == 200
    assert progress.json()["status"] == "failed"
    assert "LLM_API_KEY" in progress.json()["error"]


def test_analysis_runs_when_onchain_fails() -> None:
    asset = client.post("/watchlist", json={"symbol": "SOL"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    llm = ScriptedLlm(_scripted_replies())
    set_llm_client(llm)
    set_analysis_price_connector(FixedPrice())
    set_analysis_news_connector(FixedNews())
    set_analysis_sentiment_connector(FixedSentiment())
    set_analysis_onchain_connector(
        FixedOnChain(error=OnChainLookupError("on-chain down"))
    )

    started = client.post("/analysis/selected")
    assert started.status_code == 202
    response = client.get("/analysis/selected")
    assert response.status_code == 200
    assert response.json()["recommendation"]["action"] == "hold"
    assert "On-chain unavailable: on-chain down" in llm.calls[0][1]


def test_position_size_above_100_is_constrained() -> None:
    asset = client.post("/watchlist", json={"symbol": "BTC"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    replies = _scripted_replies()
    replies[-1] = json.dumps(
        {
            "action": "buy",
            "rationale": "Risk wanted more than the cash.",
            "position_size_percent": 150,
            "stop_loss_percent": 5,
            "take_profit_percent": 10,
            "risk_to_reward": 2,
            "risk_notes": "Oversized.",
        }
    )
    set_llm_client(ScriptedLlm(replies))
    set_analysis_price_connector(FixedPrice())
    set_analysis_news_connector(FixedNews())
    set_analysis_sentiment_connector(FixedSentiment())

    started = client.post("/analysis/selected")
    assert started.status_code == 202
    response = client.get("/analysis/selected")
    assert response.status_code == 200
    body = response.json()
    assert body["recommendation"]["position_size_percent"] == 100
    assert "constrained to 100%" in body["recommendation"]["risk_notes"]


def test_get_analysis_mismatched_selection() -> None:
    first = client.post("/watchlist", json={"symbol": "BTC"}).json()
    second = client.post("/watchlist", json={"symbol": "ETH"}).json()
    client.post(f"/watchlist/{first['id']}/select")
    set_llm_client(ScriptedLlm(_scripted_replies()))
    set_analysis_price_connector(FixedPrice())
    set_analysis_news_connector(FixedNews())
    set_analysis_sentiment_connector(FixedSentiment())
    assert client.post("/analysis/selected").status_code == 202

    client.post(f"/watchlist/{second['id']}/select")
    response = client.get("/analysis/selected")
    assert response.status_code == 404
    assert "ETH" in response.json()["detail"]


def test_failed_debate_resumes_without_repeating_finished_turns() -> None:
    asset = client.post("/watchlist", json={"symbol": "BTC"}).json()
    client.post(f"/watchlist/{asset['id']}/select")
    set_analysis_price_connector(FixedPrice())
    set_analysis_news_connector(FixedNews())
    set_analysis_sentiment_connector(FixedSentiment())
    replies = _scripted_replies()

    class PauseAfter:
        def __init__(self) -> None:
            self._replies = list(replies[:2])

        def complete(self, *, system: str, user: str) -> str:
            if not self._replies:
                raise LlmError("model paused")
            return self._replies.pop(0)

    set_llm_client(PauseAfter())
    started = client.post("/analysis/selected")
    assert started.status_code == 202
    progress = client.get("/analysis/selected/progress")
    assert progress.status_code == 200
    assert progress.json()["status"] == "failed"
    assert len(progress.json()["transcript"]) == 2
    assert "model paused" in progress.json()["error"]

    set_llm_client(ScriptedLlm(replies[2:]))
    resumed = client.post("/analysis/selected")
    assert resumed.status_code == 202
    completed = client.get("/analysis/selected")
    assert completed.status_code == 200
    assert completed.json()["recommendation"]["action"] == "hold"
    assert len(completed.json()["transcript"]) == 6
