"""Compose the atomic normalizers into a per-row pipeline.

Behavior:
    - Accumulates errors, never fails fast.
    - Order: size -> lease_type -> address -> rent (needs size) ->
      start_date -> term_months -> tenant.
    - Blocking errors (size, address, start_date, term_months, tenant_missing)
      cause a RowError return; rent_unparseable is non-blocking and becomes a
      flag on an otherwise valid NormalizedDeal.
"""

from __future__ import annotations

from datetime import date, datetime

from app.schemas.common import RowError
from app.schemas.deal import NormalizedDeal, RawDealIn

from .address import normalize_address
from .errors import ErrorCode
from .lease_type import normalize_lease_type
from .rent import normalize_rent
from .size import normalize_size

try:  # dateutil ships in prod; fall back to strict ISO if a bare venv lacks it.
    from dateutil import parser as _dateparser  # type: ignore
except ImportError:  # pragma: no cover
    _dateparser = None  # type: ignore


def _parse_start_date(raw: object) -> tuple[date | None, ErrorCode | None]:
    if raw is None:
        return None, ErrorCode.START_DATE_INVALID
    if isinstance(raw, date) and not isinstance(raw, datetime):
        return raw, None
    if isinstance(raw, datetime):
        return raw.date(), None
    if not isinstance(raw, str):
        return None, ErrorCode.START_DATE_INVALID
    text = raw.strip()
    if not text:
        return None, ErrorCode.START_DATE_INVALID
    if _dateparser is not None:
        try:
            return _dateparser.parse(text).date(), None
        except (ValueError, OverflowError, TypeError):
            return None, ErrorCode.START_DATE_INVALID
    try:  # pragma: no cover - exercised only when dateutil missing
        return datetime.fromisoformat(text).date(), None
    except ValueError:
        return None, ErrorCode.START_DATE_INVALID


def _parse_term_months(raw: object) -> tuple[int | None, ErrorCode | None]:
    # bool is an int subclass — reject before the int branch sees True/False.
    if isinstance(raw, bool) or raw is None:
        return None, ErrorCode.TERM_MONTHS_INVALID
    if isinstance(raw, int):
        return (raw, None) if raw > 0 else (None, ErrorCode.TERM_MONTHS_INVALID)
    if isinstance(raw, float):
        if raw <= 0 or raw != raw:
            return None, ErrorCode.TERM_MONTHS_INVALID
        return int(raw), None
    if isinstance(raw, str):
        text = raw.strip()
        if not text:
            return None, ErrorCode.TERM_MONTHS_INVALID
        try:
            value = int(float(text))
        except (TypeError, ValueError):
            return None, ErrorCode.TERM_MONTHS_INVALID
        return (value, None) if value > 0 else (None, ErrorCode.TERM_MONTHS_INVALID)
    return None, ErrorCode.TERM_MONTHS_INVALID


def _clean_tenant(raw: object) -> str | None:
    if raw is None:
        return None
    if not isinstance(raw, str):
        raw = str(raw)
    stripped = raw.strip()
    return stripped or None


def _clean_source(raw: object) -> str | None:
    """Pass-through metadata — coerce scalars to string, drop None/empty.

    Anything goes here; we never validate it. Preserving info via `str()`
    beats silently losing a non-string `source` in a downstream audit trail.
    """
    if raw is None:
        return None
    text = raw if isinstance(raw, str) else str(raw)
    stripped = text.strip()
    return stripped or None


# Blocking error codes cause a RowError return; anything else surfaces as a flag.
_BLOCKING: frozenset[ErrorCode] = frozenset(
    {
        ErrorCode.SIZE_UNPARSEABLE,
        ErrorCode.ADDRESS_MISSING,
        ErrorCode.ADDRESS_UNPARSEABLE,
        ErrorCode.START_DATE_INVALID,
        ErrorCode.TERM_MONTHS_INVALID,
        ErrorCode.TENANT_MISSING,
    }
)


def normalize_deal(raw: RawDealIn, index: int) -> NormalizedDeal | RowError:
    errors: list[ErrorCode] = []

    size, size_err = normalize_size(raw.size)
    if size_err:
        errors.append(size_err)

    # lease_type never errors — discard the second slot (typed Literal[None]).
    lease_type, _ = normalize_lease_type(raw.lease_type)

    address, address_err = normalize_address(raw.address)
    if address_err:
        errors.append(address_err)

    rent, rent_err = normalize_rent(raw.rent, size)
    if rent_err:
        errors.append(rent_err)

    start_date, start_err = _parse_start_date(raw.start_date)
    if start_err:
        errors.append(start_err)

    term_months, term_err = _parse_term_months(raw.term_months)
    if term_err:
        errors.append(term_err)

    tenant = _clean_tenant(raw.tenant)
    if not tenant:
        errors.append(ErrorCode.TENANT_MISSING)

    has_blocking = any(code in _BLOCKING for code in errors)
    if has_blocking:
        return RowError(index=index, tenant=tenant, errors=errors)

    # Only non-blocking path left is rent_unparseable.
    flags: list[str] = [ErrorCode.RENT_UNPARSEABLE.value] if rent_err else []

    # At this point size / address / start_date / term_months / tenant are all valid.
    assert size is not None
    assert address is not None
    assert start_date is not None
    assert term_months is not None
    assert tenant is not None

    return NormalizedDeal(
        tenant_name=tenant,
        street=address["street"],
        city=address["city"],
        state=address["state"],
        zip=address["zip"],
        size_sqft=size,
        rent_psf=rent,
        lease_type=lease_type,
        start_date=start_date,
        term_months=term_months,
        source=_clean_source(raw.source),
        flags=flags,
    )
