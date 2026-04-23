"""Tests for the `is_outlier` column on GET /deals.

z-score on avg + stddev_samp within (city, state) partition, threshold |z|>2,
minimum partition size 5, stddev must be non-zero.
"""
from decimal import Decimal

from tests.seeds import seed_deal

CLUSTER_RENTS = [Decimal(r) for r in ("30", "31", "30", "32", "29")]


def _find(items, tenant: str) -> dict:
    matches = [i for i in items if i["tenant_name"] == tenant]
    assert matches, f"tenant {tenant} missing from response: {[i['tenant_name'] for i in items]}"
    assert len(matches) == 1
    return matches[0]


def test_outlier_flagged_among_tight_cluster(client, db):
    """5 clustered rents + 1 far-off value → the far-off value is flagged."""
    # Tight cluster around $30 in Miami, FL (5 rows) + one outlier at $80.
    for i, rent in enumerate(CLUSTER_RENTS):
        seed_deal(
            db, tenant=f"Cluster {i}", street=f"{i} Main St", city="Miami", state="FL",
            rent=rent, start_date=f"2024-01-0{i + 1}",
        )
    seed_deal(
        db, tenant="Pricey Rentals", street="999 Brickell Ave", city="Miami", state="FL",
        rent=Decimal("80"), start_date="2024-01-10",
    )

    r = client.get("/deals", params={"city": "Miami", "state": "FL", "page_size": 100})
    assert r.status_code == 200
    items = r.json()["items"]
    assert len(items) == 6

    assert _find(items, "Pricey Rentals")["is_outlier"] is True
    for i in range(5):
        assert _find(items, f"Cluster {i}")["is_outlier"] is False


def test_small_partition_never_flags(client, db):
    """n<5 in the partition → is_outlier stays False even if one row is very different."""
    seed_deal(db, tenant="A", street="1 A St", city="Austin", state="TX", rent=Decimal("20"))
    seed_deal(db, tenant="B", street="2 B St", city="Austin", state="TX", rent=Decimal("21"))
    seed_deal(db, tenant="C", street="3 C St", city="Austin", state="TX", rent=Decimal("99"))

    r = client.get("/deals", params={"city": "Austin", "state": "TX"})
    items = r.json()["items"]
    assert len(items) == 3
    assert all(i["is_outlier"] is False for i in items)


def test_identical_rents_never_flag(client, db):
    """stddev = 0 → all rows False even with n>=5."""
    for i in range(5):
        seed_deal(
            db, tenant=f"Same {i}", street=f"{i} Same St", city="Denver", state="CO",
            rent=Decimal("40"), start_date=f"2024-02-0{i + 1}",
        )
    r = client.get("/deals", params={"city": "Denver", "state": "CO"})
    items = r.json()["items"]
    assert len(items) == 5
    assert all(i["is_outlier"] is False for i in items)


def test_null_rent_never_flags(client, db):
    """A row with rent_psf IS NULL is always False, regardless of partition stats."""
    for i, rent in enumerate(CLUSTER_RENTS):
        seed_deal(
            db, tenant=f"Known {i}", street=f"{i} Known St", city="Dallas", state="TX",
            rent=rent, start_date=f"2024-03-0{i + 1}",
        )
    seed_deal(
        db, tenant="Unknown Rent", street="9 Mystery St", city="Dallas", state="TX",
        rent=None, start_date="2024-03-10",
    )

    r = client.get("/deals", params={"city": "Dallas", "state": "TX"})
    items = r.json()["items"]
    null_row = _find(items, "Unknown Rent")
    assert null_row["rent_psf"] is None
    assert null_row["is_outlier"] is False


def test_outlier_per_city_partition(client, db):
    """A rent that's an outlier in one city must not falsely flag rows in another."""
    # Miami: tight cluster around $30 + one at $80 → $80 is outlier.
    for i, rent in enumerate(CLUSTER_RENTS):
        seed_deal(
            db, tenant=f"M{i}", street=f"{i} M St", city="Miami", state="FL",
            rent=rent, start_date=f"2024-04-0{i + 1}",
        )
    seed_deal(
        db, tenant="M Outlier", street="99 M St", city="Miami", state="FL",
        rent=Decimal("80"), start_date="2024-04-10",
    )

    # New York: cluster around $80 (would be an outlier in Miami, but here it's the norm).
    ny_rents = [Decimal(r) for r in ("80", "81", "79", "82", "78")]
    for i, rent in enumerate(ny_rents):
        seed_deal(
            db, tenant=f"N{i}", street=f"{i} N St", city="New York", state="NY",
            rent=rent, start_date=f"2024-05-0{i + 1}",
        )

    r = client.get("/deals", params={"page_size": 100})
    items = r.json()["items"]

    assert _find(items, "M Outlier")["is_outlier"] is True
    for i in range(5):
        assert _find(items, f"N{i}")["is_outlier"] is False
