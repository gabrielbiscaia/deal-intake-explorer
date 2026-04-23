"""Normalize a free-form address string into structured components.

Uses `usaddress.tag` to parse. Accepts both comma'd and commaless inputs:
    "1200 NW 7th Ave, Miami, FL 33136"
    "455 Brickell Ave Miami FL"

Returns a dict with keys: street, city, state (2-char upper), zip (or None).
Missing any of street / city / state is a hard failure.
"""

from __future__ import annotations

import logging

from .errors import ErrorCode

log = logging.getLogger("deal_intake.normalize.address")

try:  # Guarded import — dep is optional at module load, required at runtime.
    import usaddress  # type: ignore
except ImportError:  # pragma: no cover - docker image installs it
    usaddress = None  # type: ignore


# usaddress tag keys we care about for "street".
_STREET_KEYS = (
    "AddressNumber",
    "StreetNamePreDirectional",
    "StreetNamePreType",
    "StreetName",
    "StreetNamePostType",
    "StreetNamePostDirectional",
    "OccupancyType",
    "OccupancyIdentifier",
    "SubaddressType",
    "SubaddressIdentifier",
)


def _join(parts: dict, keys: tuple[str, ...]) -> str:
    values = [parts.get(k) for k in keys if parts.get(k)]
    return " ".join(v.strip() for v in values if v).strip()


def normalize_address(raw: object) -> tuple[dict | None, ErrorCode | None]:
    if raw is None:
        return None, ErrorCode.ADDRESS_MISSING
    if not isinstance(raw, str):
        return None, ErrorCode.ADDRESS_UNPARSEABLE

    text = raw.strip().rstrip(",").strip()
    if not text:
        return None, ErrorCode.ADDRESS_MISSING

    if usaddress is None:  # pragma: no cover - exercised only without the dep
        log.error("usaddress not installed; cannot parse address (input length=%d)", len(text))
        return None, ErrorCode.ADDRESS_UNPARSEABLE

    try:
        tagged, _ = usaddress.tag(text)
    except usaddress.RepeatedLabelError:
        # Ambiguous input — e.g. two cities or two states. Log at warning so
        # operators can spot upstream data issues without a stack trace per row.
        log.warning("usaddress rejected ambiguous input (length=%d)", len(text))
        return None, ErrorCode.ADDRESS_UNPARSEABLE
    except Exception:
        # Anything else (encoding bug, recursion, corrupt dep) should not be
        # silent — capture a full traceback so it's actionable in prod.
        log.exception("unexpected address parse failure (length=%d)", len(text))
        return None, ErrorCode.ADDRESS_UNPARSEABLE

    parts = dict(tagged)
    street = _join(parts, _STREET_KEYS)
    city = (parts.get("PlaceName") or "").strip()
    state = (parts.get("StateName") or "").strip().upper()
    zip_code = (parts.get("ZipCode") or "").strip() or None

    if not street or not city or not state:
        return None, ErrorCode.ADDRESS_UNPARSEABLE
    if len(state) != 2:
        return None, ErrorCode.ADDRESS_UNPARSEABLE

    return {"street": street, "city": city, "state": state, "zip": zip_code}, None
