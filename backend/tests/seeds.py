"""Shared test seed helpers. Keep row-insertion logic here — never duplicate in test files.

When the schema evolves, one update here fixes all dependent tests.
"""
from __future__ import annotations

from decimal import Decimal
from typing import Any


def raw_deal_batch_chicago() -> list[dict[str, Any]]:
    """Two raw (un-normalized) CRE deals in Chicago, IL.

    Shaped for `POST /deals/import`. Mixes PSF and monthly rent to exercise
    the normalization pipeline end-to-end. E2E tests derive expected values
    from this fixture via `chicago_expected_avg_psf()` so the arithmetic
    stays in sync with the data.
    """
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


def chicago_expected_avg_psf() -> float:
    """Return the expected avg rent_psf for `raw_deal_batch_chicago()`.

    Mirrors the backend's monthly→annual PSF conversion (defined in
    `app/normalize/rent.py` via `(monthly * 12) / size_sqft`). When either
    the batch values OR the normalizer formula changes, both this function
    and the batch must be updated in lockstep — otherwise the E2E
    assertion passes while the normalization contract drifts.
    """
    alpha_psf = 40.0
    beta_monthly, beta_size = 48000.0, 8000.0
    beta_psf = (beta_monthly * 12) / beta_size
    return (alpha_psf + beta_psf) / 2


def seed_deal(
    db,
    *,
    tenant: str,
    street: str,
    city: str,
    state: str,
    size: int = 1000,
    rent: Decimal | None = None,
    lease: str = "NNN",
    start_date: str = "2024-01-01",
    term_months: int = 60,
    source: str = "test",
) -> None:
    """Insert a tenant + property + deal triple. Uniqueness: (tenant, street, start_date)."""
    cur = db.cursor()
    cur.execute(
        "INSERT INTO tenants (name, name_normalized) VALUES (%s, %s) "
        "ON CONFLICT (name_normalized) DO UPDATE SET name = EXCLUDED.name RETURNING id",
        (tenant, tenant.lower()),
    )
    tenant_id = cur.fetchone()["id"]

    cur.execute(
        "INSERT INTO properties (street, city, state, zip, address_hash) "
        "VALUES (%s, %s, %s, %s, %s) "
        "ON CONFLICT (address_hash) DO UPDATE SET street = EXCLUDED.street RETURNING id",
        (street, city, state, "00000", f"h_{street}_{city}_{state}"),
    )
    property_id = cur.fetchone()["id"]

    cur.execute(
        "INSERT INTO deals (tenant_id, property_id, size_sqft, rent_psf, lease_type, "
        "start_date, term_months, source, dedupe_hash) "
        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)",
        (
            tenant_id, property_id, size, rent, lease, start_date, term_months, source,
            f"d_{tenant}_{street}_{start_date}",
        ),
    )
