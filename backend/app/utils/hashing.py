import hashlib
from datetime import date


def dedupe_hash(
    tenant_name: str,
    street: str,
    city: str,
    state: str,
    start: date,
) -> str:
    """Key for cross-batch deal dedup.

    First-write-wins via the UNIQUE constraint on deals.dedupe_hash.
    """
    key = "|".join([
        tenant_name.strip().lower(),
        street.strip().lower(),
        city.strip().lower(),
        state.strip().lower(),
        start.isoformat(),
    ])
    return hashlib.sha256(key.encode()).hexdigest()


def address_hash(
    street: str,
    city: str,
    state: str,
    zip_: str | None,
) -> str:
    """Key for property identity — lets us UPSERT a single row per physical address."""
    key = "|".join([
        street.strip().lower(),
        city.strip().lower(),
        state.strip().lower(),
        (zip_ or "").strip(),
    ])
    return hashlib.sha256(key.encode()).hexdigest()
