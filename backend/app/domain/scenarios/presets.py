from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal

from app.domain.financial.assumptions import DEFAULT_ASSUMPTIONS, Assumptions

SCENARIO_ENGINE = "phase2.v1"

# Illustrative multipliers on the Phase 1 assumption set. Not industry forecasts.
PRESET_SCALE = {
    "conservative": Decimal("0.5"),
    "balanced": Decimal("1"),
    "ambitious": Decimal("1.5"),
}


@dataclass(frozen=True, slots=True)
class Adjustments:
    aov_increase_ratio: Decimal
    aov_coverage: Decimal
    reactivation_rate: Decimal
    purchases_per_reactivated_customer: Decimal
    conversion_pp_increase: Decimal
    appointment_recoverable_share: Decimal
    expense_reduction_ratio: Decimal
    automation_share: Decimal
    marketing_efficiency_ratio: Decimal
    churn_pp_reduction: Decimal
    repeat_frequency_increase: Decimal
    preset: str
    ramp_months: int
    confirm_distinct_groups: bool
    capacity_appointments: Decimal | None


def _scale(value: Decimal, factor: Decimal, cap: Decimal = Decimal("1")) -> Decimal:
    scaled = value * factor
    if scaled > cap:
        return cap
    return scaled


def adjustments_for_preset(
    name: str,
    *,
    ramp_months: int = 0,
    confirm_distinct_groups: bool = False,
    capacity_appointments: Decimal | None = None,
    base: Assumptions = DEFAULT_ASSUMPTIONS,
) -> Adjustments:
    if name not in PRESET_SCALE:
        raise ValueError(name)
    factor = PRESET_SCALE[name]
    ramp = ramp_months if 0 <= ramp_months <= 12 else 0
    return Adjustments(
        aov_increase_ratio=_scale(base.aov_increase_ratio, factor),
        aov_coverage=base.aov_default_coverage,
        reactivation_rate=_scale(base.reactivation_rate, factor),
        purchases_per_reactivated_customer=base.purchases_per_reactivated_customer,
        conversion_pp_increase=_scale(base.conversion_pp_increase, factor),
        appointment_recoverable_share=_scale(base.appointment_recoverable_share, factor),
        expense_reduction_ratio=_scale(base.expense_reduction_ratio, factor),
        automation_share=_scale(base.automation_default_share, factor),
        marketing_efficiency_ratio=_scale(base.marketing_efficiency_ratio, factor, Decimal("0.9")),
        churn_pp_reduction=_scale(base.churn_pp_reduction, factor),
        repeat_frequency_increase=_scale(base.repeat_frequency_increase, factor),
        preset=name,
        ramp_months=ramp,
        confirm_distinct_groups=confirm_distinct_groups,
        capacity_appointments=capacity_appointments,
    )
