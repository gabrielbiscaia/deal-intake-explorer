"""Normalize the free-form `lease_type` field into the LeaseType enum.

Never errors — anything unrecognized collapses to LeaseType.UNKNOWN.
This is a load-bearing contract: the composer discards the error slot.
"""

from __future__ import annotations

import re
from typing import Literal

from app.enums import LeaseType

_WHITESPACE_RE = re.compile(r"\s+")


def _canonical(raw: object) -> str:
    if not isinstance(raw, str):
        return ""
    cleaned = raw.strip().lower().replace("-", " ").replace("_", " ")
    cleaned = _WHITESPACE_RE.sub(" ", cleaned)
    return cleaned


_NNN_TOKENS = {"nnn", "triple net", "triple net lease"}
_GROSS_TOKENS = {"gross", "gross lease", "full service gross", "fsg"}
_MODIFIED_TOKENS = {
    "modified",
    "modified gross",
    "modified gross lease",
    "mod gross",
    "mg",
}


def normalize_lease_type(raw: object) -> tuple[LeaseType, Literal[None]]:
    """Always returns (LeaseType, None) — second slot is reserved for parity with
    the other normalizers and will never be populated."""
    token = _canonical(raw)
    if not token:
        return LeaseType.UNKNOWN, None
    if token in _NNN_TOKENS:
        return LeaseType.NNN, None
    if token in _MODIFIED_TOKENS:
        return LeaseType.MODIFIED, None
    if token in _GROSS_TOKENS:
        return LeaseType.GROSS, None
    return LeaseType.UNKNOWN, None
