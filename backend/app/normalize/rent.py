"""Normalize the free-form `rent` field into a Decimal per-square-foot value.

Handles three shapes seen in broker data:
    - PSF annual:   "$34", "$34/SF", "$42.50/SF", "$22 / sf", "34"
    - Monthly rent: "45000/mo", "37500 / mo"  (requires size_sqft)
    - Garbage:      "not provided", "", None

Monthly rents convert via (monthly * 12) / size_sqft, rounded to 2dp.
Missing size for a monthly rent is an error — we cannot derive PSF.
"""

from __future__ import annotations

import re
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

from .errors import ErrorCode

_TWO_PLACES = Decimal("0.01")

# Anything with a /mo suffix is monthly; absent that, treat as annual PSF.
_MONTHLY_RE = re.compile(r"(?i)/\s*(mo|month|monthly)\b")
_NUMERIC_RE = re.compile(r"-?\d+(?:\.\d+)?")


def _to_decimal_psf(value: Decimal) -> Decimal:
    return value.quantize(_TWO_PLACES, rounding=ROUND_HALF_UP)


def normalize_rent(
    raw: object, size_sqft: int | None
) -> tuple[Decimal | None, ErrorCode | None]:
    if isinstance(raw, bool):
        return None, ErrorCode.RENT_UNPARSEABLE
    if isinstance(raw, (int, float)):
        try:
            value = Decimal(str(raw))
        except InvalidOperation:
            return None, ErrorCode.RENT_UNPARSEABLE
        if value <= 0:
            return None, ErrorCode.RENT_UNPARSEABLE
        return _to_decimal_psf(value), None

    if not isinstance(raw, str):
        return None, ErrorCode.RENT_UNPARSEABLE

    text = raw.strip()
    if not text:
        return None, ErrorCode.RENT_UNPARSEABLE

    is_monthly = bool(_MONTHLY_RE.search(text))

    match = _NUMERIC_RE.search(text.replace(",", ""))
    if not match:
        return None, ErrorCode.RENT_UNPARSEABLE

    try:
        amount = Decimal(match.group(0))
    except InvalidOperation:
        return None, ErrorCode.RENT_UNPARSEABLE

    if amount <= 0:
        return None, ErrorCode.RENT_UNPARSEABLE

    if is_monthly:
        if not size_sqft or size_sqft <= 0:
            return None, ErrorCode.RENT_UNPARSEABLE
        annual = amount * Decimal(12)
        return _to_decimal_psf(annual / Decimal(size_sqft)), None

    return _to_decimal_psf(amount), None
