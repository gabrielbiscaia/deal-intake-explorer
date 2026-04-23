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


def test_low_value_outlier_flagged(client, db):
    """Cluster around $80 + one value at $5. Guards against a future regression
    that drops `ABS(...)` from the z-score — a one-sided `(x - avg)/stddev > 2`
    would only flag high outliers."""
    high_cluster = [Decimal(r) for r in ("78", "80", "82", "79", "81")]
    for i, rent in enumerate(high_cluster):
        seed_deal(
            db, tenant=f"HighCluster {i}", street=f"{i} HC St", city="Chicago", state="IL",
            rent=rent, start_date=f"2024-11-0{i + 1}",
        )
    seed_deal(
        db, tenant="Bargain Co", street="1 Bargain St", city="Chicago", state="IL",
        rent=Decimal("5"), start_date="2024-11-09",
    )

    r = client.get("/deals", params={"city": "Chicago", "state": "IL", "page_size": 100})
    items = r.json()["items"]
    assert len(items) == 6
    assert _find(items, "Bargain Co")["is_outlier"] is True
    for i in range(5):
        assert _find(items, f"HighCluster {i}")["is_outlier"] is False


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


def test_all_null_partition_never_flags(client, db):
    """Every deal in the partition has rent_psf=NULL. The `d.rent_psf IS NULL`
    arm in the CASE short-circuits first and returns FALSE for every row — the
    count guard (which also passes) is never reached. The redundancy is by
    design: a regression removing either guard would still leave the other."""
    for i in range(6):
        seed_deal(
            db, tenant=f"NR {i}", street=f"{i} NR St", city="Phoenix", state="AZ",
            rent=None, start_date=f"2024-08-0{i + 1}",
        )

    r = client.get("/deals", params={"city": "Phoenix", "state": "AZ"})
    items = r.json()["items"]
    assert len(items) == 6
    assert all(i["is_outlier"] is False for i in items)


def test_mixed_null_count_below_threshold(client, db):
    """Partition has 4 non-null + 2 null rents. `COUNT(rent_psf) OVER w` counts
    only non-null values, so effective n=4 → below threshold → nothing flags,
    even the deviant non-null value."""
    for i, rent in enumerate([Decimal("30"), Decimal("31"), Decimal("29"), Decimal("32")]):
        seed_deal(
            db, tenant=f"MX {i}", street=f"{i} MX St", city="Seattle", state="WA",
            rent=rent, start_date=f"2024-09-0{i + 1}",
        )
    seed_deal(
        db, tenant="MX null 1", street="8 MX St", city="Seattle", state="WA",
        rent=None, start_date="2024-09-05",
    )
    seed_deal(
        db, tenant="MX null 2", street="9 MX St", city="Seattle", state="WA",
        rent=None, start_date="2024-09-06",
    )

    r = client.get("/deals", params={"city": "Seattle", "state": "WA"})
    items = r.json()["items"]
    assert len(items) == 6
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


def test_partition_size_threshold_at_n5_and_n6(client, db):
    """Pins both the count-guard threshold AND a statistical subtlety: at n=5
    with one deviant value the max possible z-score is bounded by √(n-1) ≈ 2.0,
    which never exceeds the `> 2` threshold — so even though `count < 5` passes,
    an n=5 partition still can't flag. The first n where an outlier CAN flag is
    6. Locks both edges: a future `< 5` → `<= 5` regression, AND a threshold
    tightening (e.g. `> 2` → `>= 2`) that would spuriously flag n=5 partitions."""
    # n=5: 4 tight-cluster rents + 1 deviant. Math: max z ≈ 2.0, not flagged.
    for i, rent in enumerate([Decimal("30"), Decimal("31"), Decimal("30"), Decimal("32")]):
        seed_deal(
            db, tenant=f"C5_{i}", street=f"{i} C5 St", city="Boise", state="ID",
            rent=rent, start_date=f"2024-06-0{i + 1}",
        )
    seed_deal(
        db, tenant="Far5", street="9 Far5 St", city="Boise", state="ID",
        rent=Decimal("200"), start_date="2024-06-09",
    )

    r = client.get("/deals", params={"city": "Boise", "state": "ID"})
    items = r.json()["items"]
    assert len(items) == 5
    # At n=5 nothing flags even with an extreme deviant — statistical limit.
    assert all(i["is_outlier"] is False for i in items)

    # n=6 in a different city: same pattern can now flag.
    for i, rent in enumerate(CLUSTER_RENTS):
        seed_deal(
            db, tenant=f"C6_{i}", street=f"{i} C6 St", city="Reno", state="NV",
            rent=rent, start_date=f"2024-06-0{i + 1}",
        )
    seed_deal(
        db, tenant="Far6", street="9 Far6 St", city="Reno", state="NV",
        rent=Decimal("80"), start_date="2024-06-09",
    )

    r = client.get("/deals", params={"city": "Reno", "state": "NV"})
    assert _find(r.json()["items"], "Far6")["is_outlier"] is True


def test_window_composes_with_sort_and_filters(client, db):
    """Exercises the full SQL fragment order:
    SELECT ... FROM ... WHERE ... WINDOW w AS ... ORDER BY ... LIMIT ...
    A regression swapping any two fragments (e.g., WINDOW after ORDER BY) would
    either be a syntax error or produce wrong results. Default-sort tests can't
    catch placement because they use the natural order of inserts."""
    for i, rent in enumerate(CLUSTER_RENTS):
        seed_deal(
            db, tenant=f"W{i}", street=f"{i} W St", city="Portland", state="OR",
            size=1000 + i * 100, rent=rent, start_date=f"2024-10-0{i + 1}",
        )
    seed_deal(
        db, tenant="WOut", street="9 W St", city="Portland", state="OR",
        size=5000, rent=Decimal("80"), start_date="2024-10-09",
    )

    # Filter + non-default sort + pagination — every clause exercised.
    r = client.get(
        "/deals",
        params={
            "city": "Portland",
            "state": "OR",
            "min_sqft": 1000,
            "sort": "rent_psf",
            "order": "asc",
            "page": 1,
            "page_size": 10,
        },
    )
    assert r.status_code == 200
    items = r.json()["items"]
    assert len(items) == 6
    # Rents should be sorted ascending.
    rents = [float(i["rent_psf"]) for i in items]
    assert rents == sorted(rents)
    # The outlier should still be flagged despite the non-default sort.
    assert _find(items, "WOut")["is_outlier"] is True


def test_window_evaluates_after_where_filter(client, db):
    """Window functions evaluate after WHERE, so filters reshape the partition.
    A row that's an outlier in the full dataset can stop being one when a filter
    excludes the cluster it was compared against. Pins the documented design
    choice in `sql/queries/deals.py`."""
    for i, rent in enumerate(CLUSTER_RENTS):
        seed_deal(
            db, tenant=f"S{i}", street=f"{i} S St", city="Tampa", state="FL",
            size=500, rent=rent, start_date=f"2024-07-0{i + 1}",
        )
    seed_deal(
        db, tenant="Big", street="9 Big St", city="Tampa", state="FL",
        size=5000, rent=Decimal("80"), start_date="2024-07-09",
    )

    # Without filter: full partition of 6 → Big is an outlier.
    r = client.get("/deals", params={"city": "Tampa", "state": "FL"})
    assert _find(r.json()["items"], "Big")["is_outlier"] is True

    # With min_sqft=2000 the cluster is filtered out. Big sits alone in the
    # partition (n=1 < 5) so it is NOT flagged.
    r = client.get(
        "/deals", params={"city": "Tampa", "state": "FL", "min_sqft": 2000},
    )
    items = r.json()["items"]
    assert len(items) == 1
    assert items[0]["tenant_name"] == "Big"
    assert items[0]["is_outlier"] is False


def test_api_key_enforced_on_post_import(client, monkeypatch):
    """POST /deals/import must require the key when auth is enabled. Direct
    coverage of mutating endpoints — GET-only tests could miss a regression
    that moves /import off the guarded router."""
    from app.config import settings

    monkeypatch.setattr(settings, "api_key", "test-secret")

    # No header → 401.
    r = client.post("/deals/import", json=[])
    assert r.status_code == 401

    # Correct header → 200 (empty batch is a valid no-op).
    r = client.post(
        "/deals/import", json=[], headers={"X-API-Key": "test-secret"},
    )
    assert r.status_code == 200


def test_empty_api_key_disables_auth(client, monkeypatch):
    """`API_KEY=` (empty string) is treated the same as unset — avoids surprise
    401s under `docker-compose: API_KEY: ${API_KEY:-}` when no env is exported."""
    from app.config import settings

    monkeypatch.setattr(settings, "api_key", "")
    r = client.get("/deals")
    assert r.status_code == 200
