"""End-to-end: import batch → GET /deals → GET /analytics in one test."""
from fastapi.testclient import TestClient


def _batch():
    return [
        {
            "tenant": "E2E Alpha",
            "address": "100 Main St, Chicago, IL 60601",
            "size": "5,000",
            "rent": "$40/SF",
            "lease_type": "gross",
            "start_date": "2024-03-01",
            "term_months": 36,
            "source": "e2e",
        },
        {
            "tenant": "E2E Beta",
            "address": "200 Lake Shore Dr, Chicago, IL 60614",
            "size": 8000,
            "rent": "48000/mo",
            "lease_type": "NNN",
            "start_date": "2024-06-01",
            "term_months": 60,
            "source": "e2e",
        },
    ]


def test_import_then_list_then_analytics(client: TestClient):
    """Import 2 deals; verify /deals returns both; verify /analytics agrees."""
    # 1. Import
    report = client.post("/deals/import", json=_batch()).json()
    assert report["imported"] == 2
    assert report["skipped_duplicate"] == 0
    assert report["invalid"] == []

    # 2. List filtered by city/state
    page = client.get("/deals", params={"city": "Chicago", "state": "IL"}).json()
    assert page["total"] == 2
    tenants = {d["tenant_name"] for d in page["items"]}
    assert "E2E Alpha" in tenants
    assert "E2E Beta" in tenants

    # 3. Analytics agrees — derive expected avg from the batch so the assertion
    # survives mechanical changes to _batch() values.
    alpha_psf = 40.0                       # "$40/SF" raw
    beta_psf = (48000 * 12) / 8000         # "48000/mo" @ 8000 sqft → annualize / size
    expected_avg = (alpha_psf + beta_psf) / 2

    summary = client.get(
        "/analytics/market-summary", params={"city": "Chicago", "state": "IL"}
    ).json()
    assert summary["deal_count"] == 2
    assert abs(float(summary["avg_rent_psf"]) - expected_avg) < 0.01
    assert summary["lease_type_breakdown"]["GROSS"] == 1
    assert summary["lease_type_breakdown"]["NNN"] == 1


def test_reimport_same_batch_produces_zero_imported(client: TestClient):
    """Cross-batch dedup: same data imported twice gives 0 imported on second call."""
    batch = _batch()
    first = client.post("/deals/import", json=batch).json()
    assert first["imported"] == 2

    second = client.post("/deals/import", json=batch).json()
    assert second["imported"] == 0
    assert second["skipped_duplicate"] == 2


def test_list_after_import_respects_sqft_filter(client: TestClient):
    """Import 2 deals; list with min_sqft that matches only the larger one."""
    client.post("/deals/import", json=_batch())

    page = client.get(
        "/deals", params={"city": "Chicago", "state": "IL", "min_sqft": 6000}
    ).json()
    assert page["total"] == 1
    assert page["items"][0]["tenant_name"] == "E2E Beta"
