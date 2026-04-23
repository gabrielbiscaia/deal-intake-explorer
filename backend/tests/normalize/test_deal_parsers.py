"""Unit tests for _parse_start_date and _parse_term_months — the "boring"
branches of normalize_deal that were previously only covered transitively.
"""

from __future__ import annotations

from datetime import date, datetime

import pytest

from app.normalize.deal import _parse_start_date, _parse_term_months
from app.normalize.errors import ErrorCode

pytest.importorskip("dateutil")


class TestParseStartDate:
    def test_date_passthrough(self):
        d = date(2024, 1, 15)
        assert _parse_start_date(d) == (d, None)

    def test_datetime_collapses_to_date(self):
        dt = datetime(2024, 1, 15, 10, 30, 45)
        assert _parse_start_date(dt) == (date(2024, 1, 15), None)

    def test_iso_string(self):
        assert _parse_start_date("2024-01-15") == (date(2024, 1, 15), None)

    def test_various_date_formats(self):
        assert _parse_start_date("2024-1-1")[0] == date(2024, 1, 1)
        assert _parse_start_date("Jan 15 2024")[0] == date(2024, 1, 15)
        assert _parse_start_date("2024/01/15")[0] == date(2024, 1, 15)

    @pytest.mark.parametrize(
        "raw",
        [None, "", "   ", "not a date", "2024-13-45", "completely garbage"],
    )
    def test_invalid_input(self, raw):
        value, err = _parse_start_date(raw)
        assert value is None
        assert err == ErrorCode.START_DATE_INVALID

    @pytest.mark.parametrize("raw", [42, 3.14, [2024], {"year": 2024}, True, False])
    def test_non_string_non_date_rejected(self, raw):
        value, err = _parse_start_date(raw)
        assert value is None
        assert err == ErrorCode.START_DATE_INVALID


class TestParseTermMonths:
    @pytest.mark.parametrize(
        "raw, expected",
        [
            (60, 60),
            ("60", 60),
            ("60.0", 60),
            (60.5, 60),  # float truncates
            (1, 1),
            (360, 360),
        ],
    )
    def test_valid(self, raw, expected):
        value, err = _parse_term_months(raw)
        assert value == expected
        assert err is None

    @pytest.mark.parametrize(
        "raw",
        [
            None,
            True,  # bool explicitly rejected before int branch
            False,
            0,
            -1,
            -12,
            "",
            "  ",
            "abc",
            "60 months",
            float("nan"),
            float("-inf"),
            [60],
            {"months": 60},
        ],
    )
    def test_invalid(self, raw):
        value, err = _parse_term_months(raw)
        assert value is None
        assert err == ErrorCode.TERM_MONTHS_INVALID
