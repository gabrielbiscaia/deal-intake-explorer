"""Integration tests for POST /deals/import.

Exercises the full normalize -> dedupe -> persist pipeline against the real
raw_deals.json fixture and a few targeted edge cases.
"""
import json
from pathlib import Path


def _raw_deals() -> list[dict]:
    for candidate in (Path("/raw_deals.json"), Path("/app/raw_deals.json")):
        if candidate.exists():
            return json.loads(candidate.read_text())
    # When running from the host, the file sits at the repo root.
    # backend/tests/routers/test_import.py -> parents[3] is the repo root.
    return json.loads((Path(__file__).parents[3] / "raw_deals.json").read_text())


def test_import_all_raw_deals(client):
    """Pin exact counts — raw_deals.json is stable input; drift here is a regression."""
    rows = _raw_deals()
    assert len(rows) == 18

    r = client.post("/deals/import", json=rows)
    assert r.status_code == 200
    body = r.json()

    assert body["imported"] == 14
    assert body["skipped_duplicate"] == 3
    assert len(body["invalid"]) == 1
    assert body["invalid"][0]["tenant"] == "Unknown Tenant"
    assert "address_missing" in body["invalid"][0]["errors"]

    listed = client.get("/deals", params={"page_size": 100})
    assert listed.status_code == 200
    assert listed.json()["total"] == body["imported"]


def test_import_empty_batch(client):
    r = client.post("/deals/import", json=[])
    assert r.status_code == 200
    body = r.json()
    assert body["imported"] == 0
    assert body["skipped_duplicate"] == 0
    assert body["invalid"] == []


def test_import_reimport_deduplicates_cross_batch(client):
    batch = [
        {
            "tenant": "Reimport Co",
            "address": "123 Main St, Dallas, TX 75201",
            "size": 4000,
            "rent": "$30/SF",
            "lease_type": "NNN",
            "start_date": "2024-06-01",
            "term_months": 60,
            "source": "test",
        },
        {
            "tenant": "Reimport Co 2",
            "address": "456 Elm St, Dallas, TX 75202",
            "size": 2500,
            "rent": "$25/SF",
            "lease_type": "gross",
            "start_date": "2024-07-01",
            "term_months": 36,
            "source": "test",
        },
    ]

    first = client.post("/deals/import", json=batch)
    assert first.status_code == 200
    first_body = first.json()
    assert first_body["imported"] == 2
    assert first_body["skipped_duplicate"] == 0
    assert first_body["invalid"] == []

    second = client.post("/deals/import", json=batch)
    assert second.status_code == 200
    second_body = second.json()
    assert second_body["imported"] == 0
    assert second_body["skipped_duplicate"] == 2
    assert second_body["invalid"] == []


def test_import_row_with_blank_address_returns_row_error(client):
    row = {
        "tenant": "Ghost",
        "address": "",
        "size": 1000,
        "rent": "10",
        "lease_type": "nnn",
        "start_date": "2024-01-01",
        "term_months": 12,
        "source": "test",
    }
    r = client.post("/deals/import", json=[row])
    assert r.status_code == 200
    body = r.json()
    assert body["imported"] == 0
    assert body["skipped_duplicate"] == 0
    assert len(body["invalid"]) == 1
    assert "address_missing" in body["invalid"][0]["errors"]


def test_import_in_batch_dedupe(client):
    """Two identical rows in ONE POST — first wins, second is counted as skipped."""
    same_key = {
        "tenant": "Dup Co",
        "address": "99 Commerce St, Dallas, TX 75201",
        "size": 1000,
        "rent": "$25/SF",
        "lease_type": "NNN",
        "start_date": "2024-01-01",
        "term_months": 12,
        "source": "test",
    }
    unique = {**same_key, "tenant": "Unique Co"}
    batch = [same_key, dict(same_key), unique]

    r = client.post("/deals/import", json=batch)
    assert r.status_code == 200
    body = r.json()

    assert body["imported"] == 2           # first same_key + unique
    assert body["skipped_duplicate"] == 1  # second same_key
    assert body["invalid"] == []


def test_import_tenant_case_insensitive_collision(client, db):
    """Different casing of the same tenant collapses to one row + one dedupe group."""
    row1 = {
        "tenant": "Acme Corp",
        "address": "1 Main St, Miami, FL 33101",
        "size": 1000, "rent": "$25/SF", "lease_type": "NNN",
        "start_date": "2024-01-01", "term_months": 12, "source": "test",
    }
    row2 = {**row1, "tenant": "ACME CORP"}

    r = client.post("/deals/import", json=[row1, row2])
    body = r.json()
    assert body["imported"] == 1
    assert body["skipped_duplicate"] == 1

    cur = db.cursor()
    cur.execute("SELECT count(*) AS n FROM tenants WHERE name_normalized = 'acme corp'")
    assert cur.fetchone()["n"] == 1


def test_import_address_unparseable_returns_row_error(client):
    """Ambiguous address (two cities/states) — usaddress RepeatedLabelError path."""
    row = {
        "tenant": "Weird Co",
        "address": "100 Main St Miami FL 33101 Austin TX 78701",
        "size": 1000, "rent": "10", "lease_type": "nnn",
        "start_date": "2024-01-01", "term_months": 12, "source": "test",
    }
    r = client.post("/deals/import", json=[row])
    body = r.json()
    assert body["imported"] == 0
    assert "address_unparseable" in body["invalid"][0]["errors"]


def test_import_rent_unparseable_flag_persists(client, db):
    """rent='not provided' → row persists with rent_psf=NULL + flags=['rent_unparseable']."""
    raw = {
        "tenant": "FlagTest Co",
        "address": "77 Flag Rd, Austin, TX 78701",
        "size": 5000, "rent": "not provided", "lease_type": "modified",
        "start_date": "2024-05-01", "term_months": 36, "source": "test",
    }
    r = client.post("/deals/import", json=[raw])
    body = r.json()
    assert body["imported"] == 1
    assert body["invalid"] == []

    cur = db.cursor()
    cur.execute(
        "SELECT d.rent_psf, d.flags FROM deals d JOIN tenants t ON t.id = d.tenant_id "
        "WHERE t.name_normalized = 'flagtest co'"
    )
    row = cur.fetchone()
    assert row["rent_psf"] is None
    assert row["flags"] == ["rent_unparseable"]
