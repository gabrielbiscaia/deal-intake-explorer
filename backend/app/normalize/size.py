"""Normalize the `size` field into an integer square-footage value.

Accepts:
    - ints / floats (e.g. 10000)
    - strings with commas, whitespace, and optional "sf" / "SF" suffix
    - strings like "15,500 sf", "12,000 SF", " 3,200 "

Rejects empty, None, or anything that does not reduce to a positive integer.
"""

from __future__ import annotations

import re

from .errors import ErrorCode

# Strip trailing "sf"/"SF"/"sqft"/"square feet" and whitespace/commas.
_SUFFIX_RE = re.compile(r"(?i)\b(sq\s*ft|sqft|square\s*feet|sf)\b")


def normalize_size(raw: object) -> tuple[int | None, ErrorCode | None]:
    if raw is None:
        return None, ErrorCode.SIZE_UNPARSEABLE

    # bool is an int subclass — reject before the int branch treats True as 1.
    if isinstance(raw, bool):
        return None, ErrorCode.SIZE_UNPARSEABLE
    if isinstance(raw, int):
        return (raw, None) if raw > 0 else (None, ErrorCode.SIZE_UNPARSEABLE)
    if isinstance(raw, float):
        if raw <= 0 or raw != raw:  # NaN check
            return None, ErrorCode.SIZE_UNPARSEABLE
        return int(raw), None

    if not isinstance(raw, str):
        return None, ErrorCode.SIZE_UNPARSEABLE

    cleaned = _SUFFIX_RE.sub("", raw).replace(",", "").strip()
    if not cleaned:
        return None, ErrorCode.SIZE_UNPARSEABLE

    try:
        value = round(float(cleaned))
    except (TypeError, ValueError):
        return None, ErrorCode.SIZE_UNPARSEABLE

    if value <= 0:
        return None, ErrorCode.SIZE_UNPARSEABLE
    return value, None
