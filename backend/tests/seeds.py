"""Shared test seed helpers. Keep row-insertion logic here — never duplicate in test files.

When the schema evolves, one update here fixes all dependent tests.
"""
from __future__ import annotations

from decimal import Decimal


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
