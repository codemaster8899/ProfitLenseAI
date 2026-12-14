from __future__ import annotations

from dataclasses import replace
from decimal import Decimal

from app.domain.money import number_str, optional_money_str
from app.domain.scenarios.combine import ScenarioProjection, project_scenario
from app.domain.scenarios.presets import adjustments_for_preset
from app.domain.scoring import readiness_dimensions
from app.schemas.profile import ProfileIn
from app.services.mapping import to_profile


def preview_scenario(
    profile_in: ProfileIn,
    selected: list[str],
    preset: str,
    ramp_months: int,
    confirm_distinct_groups: bool,
    capacity_appointments: str | None,
    overrides: dict[str, str],
) -> dict[str, object]:
    profile = to_profile(profile_in)
    capacity = Decimal(capacity_appointments) if capacity_appointments else None
    adjustments = adjustments_for_preset(
        preset,
        ramp_months=ramp_months,
        confirm_distinct_groups=confirm_distinct_groups,
        capacity_appointments=capacity,
    )
    if overrides:
        allowed = {
            "aov_increase_ratio",
            "aov_coverage",
            "reactivation_rate",
            "purchases_per_reactivated_customer",
            "conversion_pp_increase",
            "appointment_recoverable_share",
            "expense_reduction_ratio",
            "automation_share",
            "marketing_efficiency_ratio",
            "churn_pp_reduction",
            "repeat_frequency_increase",
        }
        changed = {key: Decimal(value) for key, value in overrides.items() if key in allowed}
        adjustments = replace(
            adjustments,
            aov_increase_ratio=changed.get("aov_increase_ratio", adjustments.aov_increase_ratio),
            aov_coverage=changed.get("aov_coverage", adjustments.aov_coverage),
            reactivation_rate=changed.get("reactivation_rate", adjustments.reactivation_rate),
            purchases_per_reactivated_customer=changed.get(
                "purchases_per_reactivated_customer",
                adjustments.purchases_per_reactivated_customer,
            ),
            conversion_pp_increase=changed.get(
                "conversion_pp_increase",
                adjustments.conversion_pp_increase,
            ),
            appointment_recoverable_share=changed.get(
                "appointment_recoverable_share",
                adjustments.appointment_recoverable_share,
            ),
            expense_reduction_ratio=changed.get(
                "expense_reduction_ratio",
                adjustments.expense_reduction_ratio,
            ),
            automation_share=changed.get("automation_share", adjustments.automation_share),
            marketing_efficiency_ratio=changed.get(
                "marketing_efficiency_ratio",
                adjustments.marketing_efficiency_ratio,
            ),
            churn_pp_reduction=changed.get("churn_pp_reduction", adjustments.churn_pp_reduction),
            repeat_frequency_increase=changed.get(
                "repeat_frequency_increase",
                adjustments.repeat_frequency_increase,
            ),
        )
    projection = project_scenario(profile, tuple(selected), adjustments)
    return {
        "projection": _projection(projection),
        "readiness_dimensions": readiness_dimensions(profile),
        "profile_updated_at": profile.updated_at.isoformat(),
    }


def _projection(projection: ScenarioProjection) -> dict[str, object]:
    return {
        "engine": projection.engine,
        "current_monthly_revenue": optional_money_str(projection.current_monthly_revenue),
        "projected_monthly_revenue": optional_money_str(projection.projected_monthly_revenue),
        "additional_monthly_revenue": optional_money_str(projection.additional_monthly_revenue),
        "growth_ratio": None
        if projection.growth_ratio is None
        else number_str(projection.growth_ratio),
        "incremental_gross_profit": optional_money_str(projection.incremental_gross_profit),
        "incremental_contribution": optional_money_str(projection.incremental_contribution),
        "direct_monthly_savings": optional_money_str(projection.direct_monthly_savings),
        "recovered_capacity": optional_money_str(projection.recovered_capacity),
        "annualized_run_rate": optional_money_str(projection.annualized_run_rate),
        "twelve_month_cumulative_additional": optional_money_str(
            projection.twelve_month_cumulative_additional
        ),
        "monthly_projected_revenue": [
            optional_money_str(value) for value in projection.monthly_projected_revenue
        ],
        "lines": [
            {
                "opportunity_id": line.opportunity_id,
                "additional_revenue": optional_money_str(line.additional_revenue),
                "direct_savings": optional_money_str(line.direct_savings),
                "recovered_capacity": optional_money_str(line.recovered_capacity),
                "included_in_total": line.included_in_total,
                "exclusion_reason": line.exclusion_reason,
            }
            for line in projection.lines
        ],
        "combined": projection.combined,
        "limitations": list(projection.limitations),
        "preset": projection.preset,
        "ramp_months": projection.ramp_months,
    }
