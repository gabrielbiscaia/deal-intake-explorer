"""Test fixtures.

Uses a dedicated `deals_test` database. Each test runs in a transaction that's
rolled back at teardown — no data leakage between tests, no truncate spam.
"""
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

TEST_DSN = os.getenv("TEST_DATABASE_URL", "postgresql://deals:deals@db:5432/deals_test")
SCHEMA_PATH = Path(__file__).parent.parent / "app" / "sql" / "schema.sql"


@pytest.fixture(scope="session")
def _test_pool():
    pool = ConnectionPool(
        conninfo=TEST_DSN,
        min_size=1,
        max_size=4,
        kwargs={"row_factory": dict_row},
        open=True,
    )
    schema_sql = SCHEMA_PATH.read_text()
    with pool.connection() as conn, conn.cursor() as cur:
        # Start each session from an empty public schema so tests are deterministic.
        # `DROP SCHEMA public CASCADE` removes tables but the `lease_type` ENUM
        # survives (it's in pg_type, not pg_namespace 'public' alone), so we drop
        # it explicitly before re-running schema.sql.
        cur.execute("DROP SCHEMA public CASCADE;")
        cur.execute("CREATE SCHEMA public;")
        cur.execute("DROP TYPE IF EXISTS lease_type;")
        cur.execute(schema_sql)
    yield pool
    pool.close()


@pytest.fixture()
def db(_test_pool):
    """Per-test transaction, force-rolled back on teardown."""
    with _test_pool.connection() as conn:
        tx = conn.transaction(force_rollback=True)
        tx.__enter__()
        try:
            yield conn
        finally:
            tx.__exit__(None, None, None)


@pytest.fixture()
def client(db):
    # `TestClient(app)` without `with` skips FastAPI's lifespan, which would
    # otherwise open the module-level production psycopg pool. The db fixture
    # already supplies a test-DB connection, wired via dependency_overrides.
    from app import db as db_module
    from app.main import app

    def _override_get_db():
        yield db

    app.dependency_overrides[db_module.get_db] = _override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()
