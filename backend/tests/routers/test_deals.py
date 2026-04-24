"""Tests for GET /deals — seeds rows with raw SQL, not /deals/import."""
from tests.seeds import seed_deal


def _seed_fixture_set(db):
    """Seed a diverse set of deals for filter/sort/pagination coverage."""
    seed_deal(
        db, tenant="Acme Corp", street="100 Biscayne Blvd", city="Miami", state="FL",
        size=2000, rent=25.00, lease="NNN", start_date="2024-01-01",
    )
    seed_deal(
        db, tenant="Beta LLC", street="200 Ocean Dr", city="Miami", state="FL",
        size=3000, rent=35.00, lease="GROSS", start_date="2024-02-01",
    )
    seed_deal(
        db, tenant="Gamma Inc", street="300 Collins Ave", city="Miami Beach", state="FL",
        size=1500, rent=40.00, lease="NNN", start_date="2024-03-01",
    )
    seed_deal(
        db, tenant="Delta Co", street="400 Fifth Ave", city="New York", state="NY",
        size=5000, rent=75.00, lease="MODIFIED", start_date="2024-04-01",
    )
    seed_deal(
        db, tenant="Epsilon Partners", street="500 Market St", city="San Francisco", state="CA",
        size=2500, rent=55.00, lease="GROSS", start_date="2024-05-01",
    )
    return 5


def test_list_deals_no_filters_returns_all(client, db):
    seeded = _seed_fixture_set(db)
    r = client.get("/deals")
    assert r.status_code == 200
    body = r.json()
    assert body["total"] == seeded
    assert len(body["items"]) == seeded
    assert body["page"] == 1
    assert body["page_size"] == 25
    # Default sort is created_at desc. All 5 seeds share a single `now()` inside
    # one transaction, so the tiebreaker within a single timestamp is
    # DB-defined. Assert the set of tenant names instead of a specific order.
    assert {i["tenant_name"] for i in body["items"]} == {
        "Acme Corp", "Beta LLC", "Gamma Inc", "Delta Co", "Epsilon Partners"
    }


def test_list_deals_city_and_state(client, db):
    _seed_fixture_set(db)
    r = client.get("/deals", params={"city": "Miami", "state": "FL"})
    assert r.status_code == 200
    body = r.json()
    assert body["total"] == 2
    for item in body["items"]:
        assert item["city"] == "Miami"
        assert item["state"] == "FL"


def test_list_deals_rent_window(client, db):
    _seed_fixture_set(db)
    r = client.get("/deals", params={"min_rent_psf": 30, "max_rent_psf": 40})
    assert r.status_code == 200
    body = r.json()
    tenants = {i["tenant_name"] for i in body["items"]}
    assert tenants == {"Beta LLC", "Gamma Inc"}
    assert body["total"] == 2


def test_list_deals_lease_type(client, db):
    _seed_fixture_set(db)
    r = client.get("/deals", params={"lease_type": "NNN"})
    assert r.status_code == 200
    body = r.json()
    assert body["total"] == 2
    assert all(i["lease_type"] == "NNN" for i in body["items"])


def test_list_deals_search_matches_tenant(client, db):
    _seed_fixture_set(db)
    r = client.get("/deals", params={"search": "acme"})
    assert r.status_code == 200
    body = r.json()
    assert body["total"] == 1
    assert body["items"][0]["tenant_name"] == "Acme Corp"


def test_list_deals_sort_rent_asc_page_1(client, db):
    _seed_fixture_set(db)
    r = client.get(
        "/deals",
        params={"sort": "rent_psf", "order": "asc", "page": 1, "page_size": 2},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["total"] == 5
    assert body["page"] == 1
    assert body["page_size"] == 2
    assert len(body["items"]) == 2
    rents = [float(i["rent_psf"]) for i in body["items"]]
    assert rents == sorted(rents)
    assert rents[0] == 25.00
    assert rents[1] == 35.00


def test_list_deals_sqft_range_filter(client, db):
    _seed_fixture_set(db)
    # Fixture sizes: 2000, 3000, 1500, 5000, 2500
    r = client.get("/deals", params={"min_sqft": 2000, "max_sqft": 3000})
    body = r.json()
    assert body["total"] == 3
    for item in body["items"]:
        assert 2000 <= item["size_sqft"] <= 3000


def test_list_deals_search_escapes_sql_wildcards(client, db):
    _seed_fixture_set(db)
    # Passing `%` should NOT match every row — wildcards are escaped.
    r = client.get("/deals", params={"search": "%"})
    assert r.json()["total"] == 0


def test_list_deals_state_length_validation(client):
    """state must be exactly 2 chars — matches /analytics surface."""
    r = client.get("/deals", params={"state": "Florida"})
    assert r.status_code == 422


def test_list_deals_page_size_validation(client):
    r = client.get("/deals", params={"page_size": 1000})
    assert r.status_code == 422


def test_list_deals_page_beyond_last_returns_empty(client, db):
    _seed_fixture_set(db)
    r = client.get("/deals", params={"page": 10, "page_size": 25})
    body = r.json()
    assert body["items"] == []
    assert body["total"] == 5


def test_list_deals_pagination_second_page(client, db):
    _seed_fixture_set(db)
    r = client.get(
        "/deals",
        params={"sort": "rent_psf", "order": "asc", "page": 2, "page_size": 2},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["total"] == 5
    assert body["page"] == 2
    assert body["page_size"] == 2
    assert len(body["items"]) == 2
    rents = [float(i["rent_psf"]) for i in body["items"]]
    assert rents == [40.00, 55.00]


def test_search_underscore_not_wildcard(client, db):
    """_ in search must be escaped; without escaping it matches any single char."""
    seed_deal(db, tenant="Tenant_Underscore", street="100 Oak St", city="Boston", state="MA")
    seed_deal(db, tenant="TenantXUnderscore", street="200 Oak St", city="Boston", state="MA")

    page = client.get("/deals", params={"search": "Tenant_"}).json()
    # Behavioral contract: '_' must be treated literally, not as a wildcard.
    # If escaping regresses, both seeded tenants would match this search.
    assert page["total"] == 1
    assert page["items"][0]["tenant_name"] == "Tenant_Underscore"


def test_search_backslash_literal(client, db):
    r"""\ in search must be escaped; without escaping it corrupts the LIKE pattern."""
    seed_deal(db, tenant=r"Back\Slash", street="1 Pine St", city="Austin", state="TX")

    page = client.get("/deals", params={"search": r"Back\Slash"}).json()
    assert page["total"] == 1
    assert page["items"][0]["tenant_name"] == r"Back\Slash"


def test_search_percent_not_wildcard(client, db):
    """% in search must be escaped; without escaping it matches every row."""
    seed_deal(db, tenant="Tenant%Percent", street="100 Maple St", city="Seattle", state="WA")
    seed_deal(db, tenant="TenantXPercent", street="200 Maple St", city="Seattle", state="WA")

    page = client.get("/deals", params={"search": "Tenant%"}).json()
    # Escaped: only the tenant with a literal % matches; "TenantXPercent" must not.
    assert page["total"] == 1
    assert page["items"][0]["tenant_name"] == "Tenant%Percent"


# -------- GET /deals/locations -----------------------------------------------


def test_locations_empty_db_returns_empty_states(client, db):
    """Empty property table → states is {} (not null). Keeps the frontend's
    Combobox empty-state branch simple — always iterate a dict, never a None."""
    del db  # No seeds; rely on the per-test rollback fixture.
    body = client.get("/deals/locations").json()
    assert body == {"states": {}}


def test_locations_groups_cities_by_state(client, db):
    """Distinct (state, city) pairs group correctly — repeated pairs collapse,
    different pairs within a state accumulate under the state key."""
    _seed_fixture_set(db)
    body = client.get("/deals/locations").json()
    assert set(body["states"].keys()) == {"CA", "FL", "NY"}
    # FL has two distinct cities (Miami + Miami Beach). Acme and Beta share
    # Miami — that pair should appear once.
    assert set(body["states"]["FL"]) == {"Miami", "Miami Beach"}
    assert body["states"]["NY"] == ["New York"]
    assert body["states"]["CA"] == ["San Francisco"]


def test_locations_sorted_state_then_city(client, db):
    """Dict insertion order is stable (Python 3.7+) and mirrors the SQL ORDER
    BY (state ASC, city ASC). Clients iterating .items() or .values() get
    alphabetical output with no client-side sort."""
    _seed_fixture_set(db)
    body = client.get("/deals/locations").json()
    assert list(body["states"].keys()) == ["CA", "FL", "NY"]
    # Within each state, cities are alphabetical — Miami < Miami Beach.
    assert body["states"]["FL"] == ["Miami", "Miami Beach"]
