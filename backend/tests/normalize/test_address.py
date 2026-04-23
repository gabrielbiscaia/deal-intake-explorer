"""Unit tests for normalize_address — comma'd + commaless inputs."""

from __future__ import annotations

import pytest

from app.normalize.address import normalize_address
from app.normalize.errors import ADDRESS_MISSING, ADDRESS_UNPARSEABLE

pytest.importorskip("usaddress")


@pytest.mark.parametrize(
    "raw,expected",
    [
        (
            "1200 NW 7th Ave, Miami, FL 33136",
            {"street": "1200 NW 7th Ave", "city": "Miami", "state": "FL", "zip": "33136"},
        ),
        (
            "455 Brickell Ave Miami FL",
            {"street": "455 Brickell Ave", "city": "Miami", "state": "FL", "zip": None},
        ),
        (
            "901 Main Street, Evanston, IL 60202",
            {"street": "901 Main Street", "city": "Evanston", "state": "IL", "zip": "60202"},
        ),
        (
            "742 King Rd, San Jose CA 95112",
            {"street": "742 King Rd", "city": "San Jose", "state": "CA", "zip": "95112"},
        ),
        (
            "77 Massachusetts Ave, Cambridge MA",
            {"street": "77 Massachusetts Ave", "city": "Cambridge", "state": "MA", "zip": None},
        ),
    ],
)
def test_normalize_address_happy(raw, expected):
    value, err = normalize_address(raw)
    assert err is None
    assert value == expected


def test_normalize_address_empty():
    value, err = normalize_address("")
    assert value is None
    assert err == ADDRESS_MISSING


def test_normalize_address_none():
    value, err = normalize_address(None)
    assert value is None
    assert err == ADDRESS_MISSING


@pytest.mark.parametrize("raw", ["gibberish", "???"])
def test_normalize_address_unparseable(raw):
    value, err = normalize_address(raw)
    assert value is None
    assert err == ADDRESS_UNPARSEABLE


def test_normalize_address_repeated_label_is_unparseable():
    """usaddress raises RepeatedLabelError on ambiguous strings (e.g. two cities + two states).

    We trap it and return ADDRESS_UNPARSEABLE — no stack trace leaks to the client.
    """
    # Two complete address triples — usaddress sees two PlaceNames and two StateNames.
    value, err = normalize_address("100 Main St Miami FL 33101 Austin TX 78701")
    assert value is None
    assert err == ADDRESS_UNPARSEABLE


def test_normalize_address_non_string_is_unparseable():
    value, err = normalize_address(12345)
    assert value is None
    assert err == ADDRESS_UNPARSEABLE
