from __future__ import annotations

from decimal import Decimal, InvalidOperation
from typing import Annotated

from pydantic import BeforeValidator

MAX_MONEY = Decimal("1000000000000000")
MAX_COUNT = Decimal("1000000000000")


def _parse(value: object, *, low: Decimal, high: Decimal) -> Decimal | None:
    if value is None or value == "":
        return None
    if isinstance(value, bool) or isinstance(value, float):
        raise ValueError("send numbers as strings")
    if isinstance(value, Decimal):
        parsed = value
    elif isinstance(value, int):
        parsed = Decimal(value)
    elif isinstance(value, str):
        try:
            parsed = Decimal(value.strip())
        except InvalidOperation as exc:
            raise ValueError("invalid decimal") from exc
    else:
        raise ValueError("invalid decimal")
    if not parsed.is_finite():
        raise ValueError("not finite")
    if parsed < low or parsed > high:
        raise ValueError("out of range")
    return parsed


def optional_money(value: object) -> Decimal | None:
    return _parse(value, low=Decimal(0), high=MAX_MONEY)


def optional_count(value: object) -> Decimal | None:
    return _parse(value, low=Decimal(0), high=MAX_COUNT)


def optional_ratio(value: object) -> Decimal | None:
    return _parse(value, low=Decimal(0), high=Decimal(1))


OptionalMoney = Annotated[Decimal | None, BeforeValidator(optional_money)]
OptionalCount = Annotated[Decimal | None, BeforeValidator(optional_count)]
OptionalRatio = Annotated[Decimal | None, BeforeValidator(optional_ratio)]
