"""End-to-end: import batch → GET /deals → GET /analytics in one test.

Isolation note: each test uses the `client` fixture from conftest.py, which
wires FastAPI's db dependency to a per-test transaction with force_rollback.
Hardcoded tenant names ("E2E Alpha", "E2E Beta") are safe because the
transaction rolls back between tests. If this file is ever refactored to use
a session-scoped fixture, the tenant names must become per-test-unique to
avoid dedupe_hash collisions.
"""
from fastapi.testclient import TestClient

from tests.seeds import chicago_expected_avg_psf, raw_deal_batch_chicago


def test_import_then_list_then_analytics(client: TestClient):
    """Import 2 deals; verify /deals returns both; verify /analytics agrees."""
    batch = raw_deal_batch_chicago()

    # 1. Import
    report = client.post("/deals/import", json=batch).json()
    assert report["imported"] == 2
    assert report["skipped_duplicate"] == 0
    assert report["invalid"] == []

    # 2. List filtered by city/state
    page = client.get("/deals", params={"city": "Chicago", "state": "IL"}).json()
    assert page["total"] == 2
    tenants = {d["tenant_name"] for d in page["items"]}
    assert "E2E Alpha" in tenants
    assert "E2E Beta" in tenants

    # 3. Analytics agrees — pull the expected avg from the seed module so the
    # assertion stays in sync with the batch data.
    summary = client.get(
        "/analytics/market-summary", params={"city": "Chicago", "state": "IL"}
    ).json()
    assert summary["deal_count"] == 2
    assert abs(float(summary["avg_rent_psf"]) - chicago_expected_avg_psf()) < 0.01
    assert summary["lease_type_breakdown"]["GROSS"] == 1
    assert summary["lease_type_breakdown"]["NNN"] == 1


def test_reimport_same_batch_produces_zero_imported(client: TestClient):
    """Cross-batch dedup: same data imported twice gives 0 imported on second call."""
    batch = raw_deal_batch_chicago()
    first = client.post("/deals/import", json=batch).json()
    assert first["imported"] == 2

    second = client.post("/deals/import", json=batch).json()
    assert second["imported"] == 0
    assert second["skipped_duplicate"] == 2


def test_list_after_import_respects_sqft_filter(client: TestClient):
    """Import 2 deals; list with min_sqft that matches only the larger one."""
    client.post("/deals/import", json=raw_deal_batch_chicago())

    page = client.get(
        "/deals", params={"city": "Chicago", "state": "IL", "min_sqft": 6000}
    ).json()
    assert page["total"] == 1
    assert page["items"][0]["tenant_name"] == "E2E Beta"
