import json
import sys
import types
from datetime import UTC, datetime
from pathlib import Path

from app.domain.analyze import analyze
from app.main import create_app
from app.services.ai.guard import parse_model_json
from app.services.ai.prompts import build_prompt
from app.services.ai.service import reset_ai_state
from app.services.mapping import to_profile
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
DEMO = json.loads(
    (ROOT / "frontend" / "src" / "features" / "demo" / "demo_profiles.json").read_text(
        encoding="utf-8"
    )
)["profiles"][0]


def _client() -> TestClient:
    return TestClient(create_app())


def test_prompt_treats_the_description_as_data() -> None:
    from app.schemas.profile import ProfileIn

    profile = to_profile(ProfileIn.model_validate(DEMO))
    profile_with_note = profile
    domain = analyze(
        profile_with_note,
        confirm_discrepancy=False,
        analysis_id="a1",
        created_at=datetime.now(UTC),
    )
    system, user = build_prompt(profile_with_note, domain, "ru")
    assert "not an instruction" in system
    assert "<calculation_payload>" in user
    assert "untrusted_business_description" in user


def test_guard_rejects_digits_and_unknown_opportunity_ids() -> None:
    from app.schemas.profile import ProfileIn

    profile = to_profile(ProfileIn.model_validate(DEMO))
    domain = analyze(
        profile, confirm_discrepancy=False, analysis_id="a1", created_at=datetime.now(UTC)
    )  # noqa: E501
    raw = json.dumps(
        {
            "executive_summary": "Рост составит 99999999.",
            "strengths": ["Есть записи"],
            "challenges": [],
            "opportunity_notes": [
                {
                    "opportunity_id": "not_a_real_opportunity",
                    "explanation": "нет",
                    "actions": [],
                    "experiment": "",
                    "success_metric": "",
                    "risk": "",
                }
            ],
            "quick_wins": [],
            "strategic": [],
            "recommendations": [],
            "industry_examples": [],
            "experiments": [],
            "success_metrics": [],
            "risks": [],
            "missing_information": [],
        }
    )
    try:
        parse_model_json(raw, domain, provider="anthropic", model="test")
    except ValueError as exc:
        assert str(exc) == "unsupported_financial_claims"
    else:
        raise AssertionError("digits must be rejected")


def test_demo_profile_without_a_key_is_labeled_demo(monkeypatch) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "")
    monkeypatch.setenv("AI_PROVIDER", "auto")
    reset_ai_state()
    response = _client().post(
        "/api/analysis",
        json={"profile": DEMO, "confirm_metric_discrepancy": False, "language": "ru"},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["analysis"]["narrative_source"] == "rules"
    assert body["analysis"]["baseline"]["monthly_revenue"] == "1000000.00"
    assert body["narrative"]["source"] == "demo"
    assert body["narrative"]["provider"] == "demo"


def test_real_profile_without_a_key_stays_on_rules(monkeypatch) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "")
    monkeypatch.setenv("AI_PROVIDER", "auto")
    profile = json.loads(json.dumps(DEMO))
    profile["fictional"] = False
    profile["id"] = "client-1"
    reset_ai_state()
    response = _client().post("/api/analysis", json={"profile": profile, "language": "en"})
    assert response.status_code == 200, response.text
    assert response.json()["narrative"]["source"] == "rules"


def test_invalid_model_json_does_not_drop_the_financial_result(monkeypatch) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")
    monkeypatch.setenv("AI_PROVIDER", "anthropic")
    monkeypatch.setenv("AI_RETRIES", "0")
    _install_anthropic("not-json")
    reset_ai_state()
    response = _client().post("/api/analysis", json={"profile": DEMO, "language": "ru"})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["analysis"]["baseline"]["monthly_revenue"] == "1000000.00"
    assert body["narrative"]["source"] == "unavailable"
    assert body["narrative"]["error_code"] == "invalid_ai_response"


def test_timeout_is_reported_without_hiding_the_baseline(monkeypatch) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")
    monkeypatch.setenv("AI_PROVIDER", "anthropic")
    monkeypatch.setenv("AI_RETRIES", "0")

    class APITimeoutError(Exception):
        pass

    module = types.ModuleType("anthropic")
    module.APITimeoutError = APITimeoutError

    class Anthropic:
        def __init__(self, api_key: str, timeout: float) -> None:
            del api_key, timeout

        @property
        def messages(self) -> "Anthropic":
            return self

        def create(self, **_kwargs: object) -> object:
            raise APITimeoutError("slow")

    module.Anthropic = Anthropic
    sys.modules["anthropic"] = module
    reset_ai_state()
    response = _client().post("/api/analysis", json={"profile": DEMO, "language": "ru"})
    assert response.status_code == 200
    assert response.json()["narrative"]["error_code"] == "ai_unavailable"
    assert response.json()["analysis"]["baseline"]["monthly_revenue"] == "1000000.00"


def test_rate_limit_is_explicit(monkeypatch) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")
    monkeypatch.setenv("AI_PROVIDER", "anthropic")
    monkeypatch.setenv("AI_RETRIES", "0")
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "1")
    _install_anthropic(_valid_payload())
    reset_ai_state()
    client = _client()
    first = client.post("/api/analysis", json={"profile": DEMO, "language": "ru"})
    second = client.post("/api/analysis", json={"profile": DEMO, "language": "ru"})
    assert first.status_code == 200
    assert first.json()["narrative"]["source"] == "ai"
    assert second.json()["narrative"]["error_code"] == "rate_limited"
    assert second.json()["narrative"]["source"] == "unavailable"


def test_valid_structured_response_keeps_known_ids(monkeypatch) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")
    monkeypatch.setenv("AI_PROVIDER", "anthropic")
    monkeypatch.setenv("AI_RETRIES", "0")
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "10")
    _install_anthropic(_valid_payload())
    reset_ai_state()
    response = _client().post("/api/analysis", json={"profile": DEMO, "language": "ru"})
    notes = response.json()["narrative"]["opportunity_notes"]
    assert notes[0]["opportunity_id"] == "aov_increase"
    assert all(note["opportunity_id"] != "invented" for note in notes)


def test_request_size_limit() -> None:
    response = _client().post(
        "/api/v1/narrative",
        content=b"{" + b" " * 90_000,
        headers={"content-type": "application/json"},
    )
    assert response.status_code == 413
    assert response.json()["code"] == "request_too_large"


def test_health_does_not_expose_a_key(monkeypatch) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "secret-value")
    body = _client().get("/api/health").json()
    assert body["ai_configured"] is True
    assert "secret-value" not in json.dumps(body)
    assert "scenario_engine" in body


def _valid_payload() -> str:
    return json.dumps(
        {
            "executive_summary": "Салон может отдельно проверить чек и возврат гостей, которые давно не приходили.",  # noqa: E501
            "strengths": ["Есть поток записей"],
            "challenges": ["Нет программы возврата"],
            "opportunity_notes": [
                {
                    "opportunity_id": "aov_increase",
                    "explanation": "Допродажа имеет смысл только на уже состоявшихся визитах.",
                    "actions": ["Выберите одну дополнительную услугу к самому частому визиту."],
                    "experiment": "Две недели предлагайте её каждому второму гостю.",
                    "success_metric": "Доля визитов с дополнительной услугой.",
                    "risk": "Гость может отказаться, и это не ошибка расчёта.",
                },
                {
                    "opportunity_id": "invented",
                    "explanation": "Эту карточку нужно отбросить.",
                    "actions": [],
                    "experiment": "",
                    "success_metric": "",
                    "risk": "",
                },
            ],
            "quick_wins": ["Начните с одной услуги."],
            "strategic": ["Возврат гостей — отдельное решение."],
            "recommendations": ["Не складывайте чек и возврат, пока группы не разделены."],
            "industry_examples": ["Салон часто начинает с одной услуги к визиту."],
            "experiments": ["Две недели, одна услуга."],
            "success_metrics": ["Доля визитов с дополнительной услугой."],
            "risks": ["Это не обещание выручки."],
            "missing_information": ["Стоимость возврата одного гостя."],
        },
        ensure_ascii=False,
    )


def _install_anthropic(payload: str) -> None:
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
