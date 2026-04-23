"""Unit tests for normalize_lease_type — never errors, UNKNOWN is the sink."""

from __future__ import annotations

import pytest

from app.enums import LeaseType
from app.normalize.lease_type import normalize_lease_type


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("nnn", LeaseType.NNN),
        ("NNN", LeaseType.NNN),
        ("triple net", LeaseType.NNN),
        ("triple-net", LeaseType.NNN),
        ("gross", LeaseType.GROSS),
        ("Gross", LeaseType.GROSS),
        ("gross lease", LeaseType.GROSS),
        ("Gross Lease", LeaseType.GROSS),
        ("GROSS", LeaseType.GROSS),
        ("modified", LeaseType.MODIFIED),
        ("Modified Gross", LeaseType.MODIFIED),
        ("mod gross", LeaseType.MODIFIED),
        ("mg", LeaseType.MODIFIED),
        ("", LeaseType.UNKNOWN),
        (None, LeaseType.UNKNOWN),
        ("weird", LeaseType.UNKNOWN),
        ("percentage", LeaseType.UNKNOWN),
    ],
)
def test_normalize_lease_type(raw, expected):
    value, err = normalize_lease_type(raw)
    assert err is None
    assert value == expected
