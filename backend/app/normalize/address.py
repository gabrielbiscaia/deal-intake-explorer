"""Normalize a free-form address string into structured components.

Uses `usaddress.tag` to parse. Accepts both comma'd and commaless inputs:
    "1200 NW 7th Ave, Miami, FL 33136"
    "455 Brickell Ave Miami FL"

Returns a dict with keys: street, city, state (2-char upper), zip (or None).
Missing any of street/city/state is a hard failure.
"""

from __future__ import annotations

from .errors import ADDRESS_MISSING, ADDRESS_UNPARSEABLE

try:  # imported lazily so module import doesn't blow up if dep is missing
    import usaddress  # type: ignore
except ImportError:  # pragma: no cover - docker image installs it
    usaddress = None  # type: ignore


# usaddress tag keys we care about.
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


def normalize_address(raw: object) -> tuple[dict | None, str | None]:
    if raw is None:
        return None, ADDRESS_MISSING
    if not isinstance(raw, str):
        return None, ADDRESS_UNPARSEABLE

    text = raw.strip().rstrip(",").strip()
    if not text:
        return None, ADDRESS_MISSING

    if usaddress is None:  # pragma: no cover - exercised only without the dep
        return None, ADDRESS_UNPARSEABLE

    try:
        tagged, _ = usaddress.tag(text)
    except usaddress.RepeatedLabelError:
        return None, ADDRESS_UNPARSEABLE
    except Exception:
        return None, ADDRESS_UNPARSEABLE

    parts = dict(tagged)
    street = _join(parts, _STREET_KEYS)
    city = (parts.get("PlaceName") or "").strip()
    state = (parts.get("StateName") or "").strip().upper()
    zip_code = (parts.get("ZipCode") or "").strip() or None

    if not street or not city or not state:
        return None, ADDRESS_UNPARSEABLE
    if len(state) != 2:
        return None, ADDRESS_UNPARSEABLE

    return {"street": street, "city": city, "state": state, "zip": zip_code}, None
