import psycopg


def test_healthz_ok(client):
    r = client.get("/healthz")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "db": "ok"}


def test_healthz_propagates_db_error_via_handler(client):
    """If the DB dependency raises psycopg.Error, the global handler returns 500."""
    from app import db as db_module
    from app.main import app

    def broken_db():
        raise psycopg.OperationalError("simulated connection loss")
        yield  # pragma: no cover — keep generator shape

    app.dependency_overrides[db_module.get_db] = broken_db
    try:
        r = client.get("/healthz")
        assert r.status_code == 500
        body = r.json()
        assert body["detail"] == "database error"
        assert body["type"] == "OperationalError"
    finally:
        # Restore whatever the `client` fixture originally set (test-DB override).
        app.dependency_overrides.clear()
