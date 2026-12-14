from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal

ENGINE_VERSION = "phase1.v1"


@dataclass(frozen=True, slots=True)
class Assumptions:
    """Illustrative scenario settings. Not industry benchmarks."""

    aov_increase_ratio: Decimal = Decimal("0.10")
    aov_default_coverage: Decimal = Decimal("1")
    reactivation_rate: Decimal = Decimal("0.15")
    purchases_per_reactivated_customer: Decimal = Decimal("1")
    conversion_pp_increase: Decimal = Decimal("0.01")
    appointment_recoverable_share: Decimal = Decimal("0.50")
    expense_reduction_ratio: Decimal = Decimal("0.05")
    automation_default_share: Decimal = Decimal("0.30")
    marketing_efficiency_ratio: Decimal = Decimal("0.10")
    churn_pp_reduction: Decimal = Decimal("0.02")
    repeat_frequency_increase: Decimal = Decimal("0.25")


DEFAULT_ASSUMPTIONS = Assumptions()
