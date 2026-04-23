"""Tests for app.db — schema load idempotency and CREATE TYPE guarding.

Why this matters: schema.sql runs on every app startup via `init_db()`. If it isn't
self-guarded (DO-block for CREATE TYPE + IF NOT EXISTS for CREATE TABLE), the second
startup errors out. This test pins that invariant.
"""
from __future__ import annotations


def test_init_db_is_idempotent(_test_pool):
    """Running schema.sql twice back-to-back must not raise."""
    from app import db as db_module

    original_pool = db_module.pool
    db_module.pool = _test_pool
    try:
        # Fixture already ran schema.sql once during session setup; these
        # are calls #2 and #3 — both must be no-ops, not error.
        db_module.init_db()
        db_module.init_db()
    finally:
        db_module.pool = original_pool


def test_schema_has_expected_tables(_test_pool):
    """The three required tables + lease_type enum must exist after init_db."""
    with _test_pool.connection() as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
        )
        tables = [row["tablename"] for row in cur.fetchall()]
    assert tables == ["deals", "properties", "tenants"]

    with _test_pool.connection() as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT enumlabel FROM pg_enum "
            "WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'lease_type') "
            "ORDER BY enumsortorder"
        )
        labels = [row["enumlabel"] for row in cur.fetchall()]
    assert labels == ["NNN", "GROSS", "MODIFIED", "UNKNOWN"]
