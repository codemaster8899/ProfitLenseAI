from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

from app.domain.errors import DomainError

MONEY_QUANT = Decimal("0.01")
RATIO_QUANT = Decimal("0.0001")
MAX_MONEY = Decimal("1000000000000000")  # 10^15
MAX_COUNT = Decimal("1000000000000")  # 10^12
DISCREPANCY_FLOOR = Decimal("1.00")
DISCREPANCY_RELATIVE = Decimal("0.001")


def parse_decimal(value: Decimal | int | str) -> Decimal:
    if isinstance(value, bool):
        raise DomainError("not_finite", message_key="errors.not_finite")
    try:
        parsed = value if isinstance(value, Decimal) else Decimal(str(value))
    except (InvalidOperation, ValueError) as exc:
        raise DomainError("not_finite", message_key="errors.not_finite") from exc
    if not parsed.is_finite():
        raise DomainError("not_finite", message_key="errors.not_finite")
    return parsed


def money(value: Decimal) -> Decimal:
    return value.quantize(MONEY_QUANT, rounding=ROUND_HALF_UP)


def money_str(value: Decimal) -> str:
    return format(money(value), "f")


def number_str(value: Decimal) -> str:
    text = format(value, "f")
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return text or "0"


def optional_money_str(value: Decimal | None) -> str | None:
    if value is None:
        return None
    return money_str(value)


def ensure_money(value: Decimal, *, field: str) -> Decimal:
    parsed = parse_decimal(value)
    if parsed < 0:
        raise DomainError(
            "negative_amount",
            message_key="errors.negative_amount",
            details={"field": field},
        )
    if parsed > MAX_MONEY:
        raise DomainError(
            "amount_too_large",
            message_key="errors.amount_too_large",
            details={"field": field},
        )
    return parsed


def ensure_count(value: Decimal, *, field: str) -> Decimal:
    parsed = parse_decimal(value)
    if parsed < 0:
        raise DomainError(
            "negative_amount",
            message_key="errors.negative_amount",
            details={"field": field},
        )
    if parsed > MAX_COUNT:
        raise DomainError(
            "amount_too_large",
            message_key="errors.amount_too_large",
            details={"field": field},
        )
    return parsed


def ensure_ratio(value: Decimal, *, field: str) -> Decimal:
    parsed = parse_decimal(value)
    if parsed < 0 or parsed > 1:
        raise DomainError(
            "invalid_ratio",
            message_key="errors.invalid_ratio",
            details={"field": field},
        )
    return parsed


def discrepancy_threshold(stated_revenue: Decimal) -> Decimal:
    return max(DISCREPANCY_FLOOR, abs(stated_revenue) * DISCREPANCY_RELATIVE)
