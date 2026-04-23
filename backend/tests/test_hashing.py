"""Unit tests for the hashing utilities.

These are the basis for deal and property deduplication — a bug here
silently corrupts idempotency. Previously only exercised transitively
through import integration tests, which means regressions could slip in.
"""

from __future__ import annotations

from datetime import date

from app.utils.hashing import address_hash, dedupe_hash


def test_dedupe_hash_is_case_and_whitespace_insensitive():
    canonical = dedupe_hash("Acme", "1 Main St", "Miami", "FL", date(2024, 1, 1))
    assert (
        dedupe_hash(" acme ", " 1 MAIN ST ", " MIAMI ", " fl ", date(2024, 1, 1))
        == canonical
    )


def test_dedupe_hash_differs_on_any_field_change():
    base = ("Acme", "1 Main St", "Miami", "FL", date(2024, 1, 1))
    canonical = dedupe_hash(*base)
    assert dedupe_hash("Beta", *base[1:]) != canonical
    assert dedupe_hash(base[0], "2 Oak Ave", *base[2:]) != canonical
    assert dedupe_hash(*base[:2], "Austin", *base[3:]) != canonical
    assert dedupe_hash(*base[:3], "TX", base[4]) != canonical
    assert dedupe_hash(*base[:4], date(2024, 2, 1)) != canonical


def test_dedupe_hash_is_deterministic():
    d = date(2024, 1, 1)
    assert dedupe_hash("A", "B", "C", "FL", d) == dedupe_hash("A", "B", "C", "FL", d)


def test_address_hash_treats_none_and_empty_zip_as_equal():
    h_none = address_hash("1 Main St", "Miami", "FL", None)
    h_empty = address_hash("1 Main St", "Miami", "FL", "")
    assert h_none == h_empty


def test_address_hash_distinguishes_different_zips():
    a = address_hash("1 Main St", "Miami", "FL", "33101")
    b = address_hash("1 Main St", "Miami", "FL", "33102")
    assert a != b


def test_address_hash_case_and_whitespace_insensitive():
    a = address_hash("1 Main St", "Miami", "FL", "33101")
    b = address_hash(" 1 MAIN ST ", " MIAMI ", " fl ", "33101")
    assert a == b


def test_hash_output_shape():
    """sha256 hex digest — always 64 chars, lowercase hex."""
    h = dedupe_hash("A", "B", "C", "FL", date(2024, 1, 1))
    assert len(h) == 64
    assert all(c in "0123456789abcdef" for c in h)
    a = address_hash("A", "B", "FL", "12345")
    assert len(a) == 64
    assert all(c in "0123456789abcdef" for c in a)
