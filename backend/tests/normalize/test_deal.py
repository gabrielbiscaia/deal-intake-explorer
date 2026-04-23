"""Unit tests for the normalize_deal composer — real rows from raw_deals.json."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

import pytest

from app.enums import LeaseType
from app.normalize.deal import normalize_deal
from app.normalize.errors import ErrorCode
from app.schemas.common import RowError
from app.schemas.deal import NormalizedDeal, RawDealIn

pytest.importorskip("usaddress")
pytest.importorskip("dateutil")


def test_normalize_deal_acme_logistics_happy_path():
    raw = RawDealIn(
        tenant="Acme Logistics",
        address="1200 NW 7th Ave, Miami, FL 33136",
        size="10,000",
        rent="$34/SF",
        lease_type="triple net",
        start_date="2024-02-01",
        term_months=60,
        source="broker-email",
    )
    result = normalize_deal(raw, index=0)
    assert isinstance(result, NormalizedDeal)
    assert result.tenant_name == "Acme Logistics"
    assert result.street == "1200 NW 7th Ave"
    assert result.city == "Miami"
    assert result.state == "FL"
    assert result.zip == "33136"
    assert result.size_sqft == 10000
    assert result.rent_psf == Decimal("34.00")
    assert result.lease_type == LeaseType.NNN
    assert result.start_date == date(2024, 2, 1)
    assert result.term_months == 60
    assert result.source == "broker-email"
    assert result.flags == []


def test_normalize_deal_sunrise_health_monthly_rent():
    raw = RawDealIn(
        tenant="Sunrise Health",
        address="88 Market St, Austin, TX 78701",
        size=8500,
        rent="45000/mo",
        lease_type="gross",
        start_date="2023-11-15",
        term_months="48",
        source="internal",
    )
    result = normalize_deal(raw, index=2)
    assert isinstance(result, NormalizedDeal)
    assert result.size_sqft == 8500
    assert result.rent_psf == Decimal("63.53")  # (45000 * 12) / 8500
    assert result.lease_type == LeaseType.GROSS
    assert result.term_months == 48
    assert result.flags == []


def test_normalize_deal_greenline_tech_unparseable_rent_is_flag_not_error():
    raw = RawDealIn(
        tenant="Greenline Tech",
        address="77 Massachusetts Ave, Cambridge MA",
        size="9000",
        rent="not provided",
        lease_type="modified",
        start_date="2022-10-01",
        term_months=60,
        source="crm-export",
    )
    result = normalize_deal(raw, index=8)
    assert isinstance(result, NormalizedDeal)
    assert result.rent_psf is None
    assert result.flags == [ErrorCode.RENT_UNPARSEABLE.value]
    assert result.lease_type == LeaseType.MODIFIED


def test_normalize_deal_missing_address_becomes_row_error():
    raw = RawDealIn(
        tenant="Unknown Tenant",
        address="",
        size="5000",
        rent="$30/SF",
        lease_type="",
        start_date="2022-01-01",
        term_months=60,
        source="csv-import",
    )
    result = normalize_deal(raw, index=14)
    assert isinstance(result, RowError)
    assert result.index == 14
    assert result.tenant == "Unknown Tenant"
    assert result.errors == [ErrorCode.ADDRESS_MISSING]


def test_normalize_deal_accumulates_multiple_errors():
    raw = RawDealIn(
        tenant="",
        address="",
        size="garbage",
        rent="not provided",
        lease_type="whatever",
        start_date="not a date",
        term_months="abc",
        source="x",
    )
    result = normalize_deal(raw, index=99)
    assert isinstance(result, RowError)
    assert result.index == 99
    assert result.tenant is None
    # Insertion order: size -> address -> rent -> start_date -> term_months -> tenant.
    assert result.errors == [
        ErrorCode.SIZE_UNPARSEABLE,
        ErrorCode.ADDRESS_MISSING,
        ErrorCode.RENT_UNPARSEABLE,
        ErrorCode.START_DATE_INVALID,
        ErrorCode.TERM_MONTHS_INVALID,
        ErrorCode.TENANT_MISSING,
    ]
