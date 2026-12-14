import json
import sys
import types
from pathlib import Path

from app.main import create_app
from app.services.ai.service import reset_ai_state
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
DEMOS = json.loads(
    (ROOT / "frontend" / "src" / "features" / "demo" / "demo_profiles.json").read_text(
        encoding="utf-8"
    )
)["profiles"]
BEAUTY = DEMOS[0]


def _client() -> TestClient:
    return TestClient(create_app())


def test_demo_plan_is_labeled_and_uses_real_opportunity_ids(monkeypatch) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "")
    monkeypatch.setenv("AI_PROVIDER", "auto")
    reset_ai_state()
    response = _client().post(
        "/api/action-plan",
        json={"profile": BEAUTY, "language": "ru", "selected": ["aov_increase", "reactivation"]},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["source"] == "demo"
    ids = {task["opportunity_id"] for task in body["tasks"]}
    assert ids <= {"aov_increase", "reactivation"}
    assert any(task["week"] == 1 for task in body["tasks"])
    assert "₽" not in json.dumps(body["tasks"])


def test_real_profile_without_a_key_does_not_invent_a_plan(monkeypatch) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "")
    profile = json.loads(json.dumps(BEAUTY))
    profile["fictional"] = False
    profile["id"] = "client-plan"
    reset_ai_state()
    response = _client().post("/api/action-plan", json={"profile": profile, "language": "en"})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["source"] == "unavailable"
    assert body["tasks"] == []
    assert body["error_code"] == "missing_credentials"


def test_model_plan_rejects_a_money_claim(monkeypatch) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")
    monkeypatch.setenv("AI_PROVIDER", "anthropic")
    monkeypatch.setenv("AI_RETRIES", "0")
    _install(_payload("Вырастите на 50000."))
    reset_ai_state()
    response = _client().post(
        "/api/action-plan",
        json={"profile": BEAUTY, "selected": ["aov_increase"], "language": "ru"},
    )
    assert response.json()["source"] == "unavailable"
    assert response.json()["error_code"] == "unsupported_financial_claims"


def test_demo_marketing_is_labeled_and_real_profile_is_not(monkeypatch) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "")
    reset_ai_state()
    demo = _client().post(
        "/api/marketing-toolkit",
        json={"profile": BEAUTY, "opportunity_id": "reactivation", "tone": "friendly", "language": "ru"},  # noqa: E501
    )
    assert demo.status_code == 200, demo.text
    assert demo.json()["source"] == "demo"
    assert demo.json()["items"][0]["kind"] == "telegram"
    real_profile = json.loads(json.dumps(BEAUTY))
    real_profile["fictional"] = False
    real = _client().post(
        "/api/marketing-toolkit",
        json={"profile": real_profile, "opportunity_id": "reactivation", "tone": "premium"},
    )
    assert real.json()["source"] == "unavailable"
    assert real.json()["items"] == []


def test_marketing_rejects_a_scarcity_claim(monkeypatch) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")
    monkeypatch.setenv("AI_PROVIDER", "anthropic")
    monkeypatch.setenv("AI_RETRIES", "0")
    _install(
        json.dumps(
            {
                "items": [
                    {"kind": "telegram", "title": "Возврат", "body": "Только сегодня последнее место."}  # noqa: E501
                ]
            }
        )
    )
    reset_ai_state()
    response = _client().post(
        "/api/marketing-toolkit",
        json={"profile": BEAUTY, "opportunity_id": "reactivation", "kinds": ["telegram"], "tone": "friendly"},  # noqa: E501
    )
    assert response.json()["error_code"] == "unsupported_marketing_claim"


def _payload(description: str) -> str:
    return json.dumps(
        {
            "tasks": [
                {
                    "id": "aov_increase-w1",
                    "opportunity_id": "aov_increase",
                    "week": 1,
                    "title": "Допродажа",
                    "description": description,
                    "priority": "high",
                    "effort": "low",
                    "outcome": "Понятно, повторять ли шаг.",
                    "success_metric": "Доля согласий.",
                }
            ]
        },
        ensure_ascii=False,
    )


def _install(payload: str) -> None:
    module = types.ModuleType("anthropic")

    class Block:
        type = "text"
        text = payload

    class Response:
        content = [Block()]

    class Anthropic:
        def __init__(self, api_key: str, timeout: float) -> None:
            del api_key, timeout

        @property
        def messages(self) -> "Anthropic":
            return self

        def create(self, **_kwargs: object) -> Response:
            return Response()

    module.Anthropic = Anthropic
    sys.modules["anthropic"] = module
