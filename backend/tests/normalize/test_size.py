"""Unit tests for normalize_size — pure function, no DB."""

from __future__ import annotations

import pytest

from app.normalize.errors import ErrorCode
from app.normalize.size import normalize_size


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("10,000", 10000),
        (10000, 10000),
        ("15,500 sf", 15500),
        ("12,000 SF", 12000),
        (" 3,200 ", 3200),
        ("7500", 7500),
        ("2,100", 2100),
        (1800, 1800),
        (4800.0, 4800),
    ],
)
def test_normalize_size_happy(raw, expected):
    value, err = normalize_size(raw)
    assert err is None
    assert value == expected


@pytest.mark.parametrize("raw", ["", None, "abc", "   ", "sf", 0, -10, True, False])
def test_normalize_size_unparseable(raw):
    value, err = normalize_size(raw)
    assert value is None
    assert err == ErrorCode.SIZE_UNPARSEABLE
