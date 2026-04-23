"""Unit tests for normalize_rent — PSF and monthly paths."""

from __future__ import annotations

from decimal import Decimal

import pytest

from app.normalize.errors import ErrorCode
from app.normalize.rent import normalize_rent


@pytest.mark.parametrize(
    "raw,size,expected",
    [
        ("34", None, Decimal("34.00")),
        ("$34", None, Decimal("34.00")),
        ("$34/SF", None, Decimal("34.00")),
        ("$42.50/SF", None, Decimal("42.50")),
        ("$22 / sf", None, Decimal("22.00")),
        ("$68/SF", 5200, Decimal("68.00")),
        (34, None, Decimal("34.00")),
    ],
)
def test_normalize_rent_psf(raw, size, expected):
    value, err = normalize_rent(raw, size)
    assert err is None
    assert value == expected


def test_normalize_rent_monthly_with_size():
    value, err = normalize_rent("45000/mo", 8500)
    assert err is None
    # (45000 * 12) / 8500 = 63.529... -> 63.53
    assert value == Decimal("63.53")


def test_normalize_rent_monthly_with_spaces():
    value, err = normalize_rent("37500 / mo", 7500)
    assert err is None
    # (37500 * 12) / 7500 = 60.00
    assert value == Decimal("60.00")


@pytest.mark.parametrize(
    "raw,size",
    [
        ("45000/mo", None),
        ("not provided", None),
        ("", None),
        (None, None),
        ("abc", None),
        ("$0/SF", None),
    ],
)
def test_normalize_rent_unparseable(raw, size):
    value, err = normalize_rent(raw, size)
    assert value is None
    assert err == ErrorCode.RENT_UNPARSEABLE
