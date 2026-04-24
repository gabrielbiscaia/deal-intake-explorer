"""Integration tests for GET /analytics/market-summary."""
from decimal import Decimal

from tests.seeds import seed_deal


def _seed_miami_and_austin(db):
    # Miami/FL: 4 NNN with rent [30, 34, 36, 40], 1 GROSS rent 28, 1 UNKNOWN rent NULL.
    miami = [
        ("Acme 1", "100 A St", 1000, Decimal("30"), "NNN"),
        ("Acme 2", "101 A St", 1000, Decimal("34"), "NNN"),
        ("Acme 3", "102 A St", 1000, Decimal("36"), "NNN"),
        ("Acme 4", "103 A St", 1000, Decimal("40"), "NNN"),
        ("Acme 5", "104 A St", 1000, Decimal("28"), "GROSS"),
        ("Acme 6", "105 A St", 1000, None, "UNKNOWN"),
    ]
    for tenant, street, size, rent, lease in miami:
        seed_deal(
            db, tenant=tenant, street=street, city="Miami", state="FL",
            size=size, rent=rent, lease=lease,
        )
    # One Austin/TX deal, isolated market.
    seed_deal(
        db, tenant="Austin Co", street="1 Congress Ave", city="Austin", state="TX",
        size=2000, rent=Decimal("45"), lease="NNN",
    )


def test_market_summary_miami(client, db):
    _seed_miami_and_austin(db)

    r = client.get("/analytics/market-summary", params={"city": "Miami", "state": "FL"})
    assert r.status_code == 200
    body = r.json()

    assert body["deal_count"] == 6
    # avg over 5 non-null: (30+34+36+40+28)/5 = 33.6
    assert Decimal(body["avg_rent_psf"]) == Decimal("33.6")
    # median of [28, 30, 34, 36, 40] = 34
    assert Decimal(body["median_rent_psf"]) == Decimal("34")
    assert body["lease_type_breakdown"] == {
        "NNN": 4,
        "GROSS": 1,
        "MODIFIED": 0,
        "UNKNOWN": 1,
    }


def test_market_summary_austin_single_bucket(client, db):
    _seed_miami_and_austin(db)

    r = client.get("/analytics/market-summary", params={"city": "Austin", "state": "TX"})
    assert r.status_code == 200
    body = r.json()

    assert body["deal_count"] == 1
    assert Decimal(body["avg_rent_psf"]) == Decimal("45")
    assert Decimal(body["median_rent_psf"]) == Decimal("45")
    assert body["lease_type_breakdown"] == {
        "NNN": 1,
        "GROSS": 0,
        "MODIFIED": 0,
        "UNKNOWN": 0,
    }


def test_market_summary_empty_market(client, db):
    _seed_miami_and_austin(db)

    r = client.get("/analytics/market-summary", params={"city": "Denver", "state": "CO"})
    assert r.status_code == 200
    body = r.json()

    assert body["deal_count"] == 0
    assert body["avg_rent_psf"] is None
    assert body["median_rent_psf"] is None
    assert body["lease_type_breakdown"] == {
        "NNN": 0,
        "GROSS": 0,
        "MODIFIED": 0,
        "UNKNOWN": 0,
    }


def test_market_summary_state_is_case_insensitive(client, db):
    _seed_miami_and_austin(db)

    r = client.get("/analytics/market-summary", params={"city": "Miami", "state": "fl"})
    assert r.status_code == 200
    body = r.json()

    assert body["deal_count"] == 6
    assert body["lease_type_breakdown"]["NNN"] == 4


def test_market_summary_decimals_quantized_to_2dp(client, db):
    """Response must pin rent decimals to exactly 2 places — no trailing precision noise."""
    _seed_miami_and_austin(db)

    r = client.get("/analytics/market-summary", params={"city": "Miami", "state": "FL"})
    body = r.json()

    # Exact string match (not just numeric equality) — the whole point of quantizing.
    assert body["avg_rent_psf"] == "33.60"
    assert body["median_rent_psf"] == "34.00"


def test_market_summary_sqft_bounds_filter(client, db):
    """min_sqft eliminates Miami's 1000-sqft rows — deal_count drops to 0."""
    _seed_miami_and_austin(db)
    r = client.get(
        "/analytics/market-summary",
        params={"city": "Miami", "state": "FL", "min_sqft": 2000},
    )
    body = r.json()
    assert body["deal_count"] == 0
    assert body["avg_rent_psf"] is None


def test_market_summary_state_length_validation(client):
    r = client.get(
        "/analytics/market-summary", params={"city": "Miami", "state": "Florida"}
    )
    assert r.status_code == 422


def test_market_summary_negative_sqft_validation(client):
    r = client.get(
        "/analytics/market-summary",
        params={"city": "Miami", "state": "FL", "min_sqft": -1},
    )
    assert r.status_code == 422


def test_sqft_filter_removes_all_deals_returns_zeros(client, db):
    """min_sqft larger than every seeded deal returns count=0 and null rents."""
    seed_deal(
        db, tenant="Tiny Office", street="1 Phoenix Blvd", city="Phoenix",
        state="AZ", size=500, rent=Decimal("30.00"),
    )

    summary = client.get(
        "/analytics/market-summary",
        params={"city": "Phoenix", "state": "AZ", "min_sqft": 100_000},
    ).json()
    assert summary["deal_count"] == 0
    assert summary["avg_rent_psf"] is None
    assert summary["median_rent_psf"] is None
    assert all(v == 0 for v in summary["lease_type_breakdown"].values())
