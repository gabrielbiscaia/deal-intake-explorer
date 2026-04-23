"""Hashing helpers for deduplication.

Two distinct `NewType`s make accidental swaps (dedupe_hash vs address_hash)
catchable by the type checker instead of silently corrupting dedup.
"""
import hashlib
from datetime import date
from typing import NewType

DedupeHash = NewType("DedupeHash", str)
AddressHash = NewType("AddressHash", str)


def dedupe_hash(
    tenant_name: str,
    street: str,
    city: str,
    state: str,
    start: date,
) -> DedupeHash:
    key = "|".join([
        tenant_name.strip().lower(),
        street.strip().lower(),
        city.strip().lower(),
        state.strip().lower(),
        start.isoformat(),
    ])
    return DedupeHash(hashlib.sha256(key.encode()).hexdigest())


def address_hash(
    street: str,
    city: str,
    state: str,
    zip_: str | None,
) -> AddressHash:
    # Case/whitespace-insensitive so the same physical address collapses to one row.
    key = "|".join([
        street.strip().lower(),
        city.strip().lower(),
        state.strip().lower(),
        (zip_ or "").strip(),
    ])
    return AddressHash(hashlib.sha256(key.encode()).hexdigest())
