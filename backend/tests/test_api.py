import json
from pathlib import Path

from app.main import create_app
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
DEMOS = json.loads(
    (ROOT / "frontend" / "src" / "features" / "demo" / "demo_profiles.json").read_text(
        encoding="utf-8"
    )
)
client = TestClient(create_app())


def test_health() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["engine_version"] == "phase1.v1"
    assert body["narrative_source"] == "rules"


def test_openapi_lists_phase_1_routes() -> None:
    schema = client.get("/openapi.json").json()
    assert "/api/v1/analysis" in schema["paths"]
    assert "/api/v1/baseline" in schema["paths"]
    assert "/api/v1/scenarios" not in schema["paths"]


def test_cross_site_write_is_rejected_and_a_missing_header_is_allowed() -> None:
    blocked = client.post(
        "/api/v1/baseline",
        json={"financial": {}},
        headers={"sec-fetch-site": "cross-site"},
    )
    assert blocked.status_code == 403
    assert blocked.json()["code"] == "cross_site_write_blocked"

    allowed = client.post("/api/v1/baseline", json={"financial": {}})
    assert allowed.status_code == 200


def test_float_money_is_rejected() -> None:
    response = client.post(
        "/api/v1/baseline",
        json={"financial": {"monthly_revenue": 1000.5}},
    )
    assert response.status_code == 422
    assert response.json()["code"] == "invalid_request"


def test_baseline_derives_the_missing_metric() -> None:
    response = client.post(
        "/api/v1/baseline",
        json={
            "financial": {
                "monthly_revenue": "1000000",
                "monthly_transactions": "400",
            }
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["average_order_value"] == "2500.00"
    assert body["aov_source"] == "derived"
    assert body["derived_fields"] == ["average_order_value"]


def test_demo_profiles_use_the_engine_and_do_not_sum_opportunities() -> None:
    expected = {
        "demo-beauty": {
            "monthly_revenue": "1000000.00",
            "gross_profit": "600000.00",
            "operating_profit": "520000.00",
            "aov_increase": "100000.00",
            "reactivation": "97500.00",
            "appointment_recovery": "45000.00",
            "marketing_lower_cac": "8000.00",
        },
        "demo-coffee": {
            "monthly_revenue": "1200000.00",
            "aov_increase": "120000.00",
            "marketing_lower_cac": "4000.00",
        },
        "demo-ecommerce": {
            "monthly_revenue": "2400000.00",
            "aov_increase": "240000.00",
            "reactivation": "540000.00",
            "conversion": "600000.00",
            "marketing_higher_volume": "266666.67",
            "marketing_lower_cac": "20000.00",
        },
    }
    for demo in DEMOS["profiles"]:
        response = client.post(
            "/api/v1/analysis",
            json={"profile": demo, "confirm_metric_discrepancy": False},
        )
        assert response.status_code == 200, response.text
        body = response.json()
        assert body["narrative_source"] == "rules"
        assert body["combination_policy"]["do_not_sum_revenue"] is True
        assert "combined_total" not in body
        assert demo["fictional"] is True
        figures = expected[demo["id"]]
        assert body["baseline"]["monthly_revenue"] == figures["monthly_revenue"]
        for key in ("gross_profit", "operating_profit"):
            if key in figures:
                assert body["baseline"][key] == figures[key]
        found = {item["id"]: item for item in body["opportunities"]}
        for opportunity_id, amount in figures.items():
            if opportunity_id in {"monthly_revenue", "gross_profit", "operating_profit"}:
                continue
            card = found[opportunity_id]
            revenue = card["estimated_additional_revenue"]
            savings = card["estimated_direct_cost_savings"]
            assert amount in {revenue, savings}


def test_discrepancy_requires_confirmation() -> None:
    profile = json.loads(json.dumps(DEMOS["profiles"][0]))
    profile["financial"]["average_order_value"] = "2000"
    blocked = client.post(
        "/api/v1/analysis",
        json={"profile": profile, "confirm_metric_discrepancy": False},
    )
    assert blocked.status_code == 422
    assert blocked.json()["code"] == "metric_discrepancy"
    assert blocked.json()["details"]["implied_monthly_revenue"] == "800000.00"

    confirmed = client.post(
        "/api/v1/analysis",
        json={"profile": profile, "confirm_metric_discrepancy": True},
    )
    assert confirmed.status_code == 200
    amounts = {
        item["id"]: item["estimated_additional_revenue"]
        for item in confirmed.json()["opportunities"]
    }
    assert amounts["aov_increase"] == "80000.00"
