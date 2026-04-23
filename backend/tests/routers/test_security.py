"""Tests for optional static API-key auth.

The key is unset by default (fixture `client` doesn't touch `settings.api_key`),
so existing tests stay green. These tests opt-in via `monkeypatch` on
`settings.api_key` to simulate a production config where auth is enabled.
"""
import pytest

from app.config import settings


@pytest.fixture()
def api_key_enabled(monkeypatch):
    """Enable API-key auth for this test only."""
    monkeypatch.setattr(settings, "api_key", "test-secret")
    yield "test-secret"


def test_api_key_missing_returns_401(client, api_key_enabled):
    r = client.get("/deals")
    assert r.status_code == 401
    assert r.json()["detail"] == "Invalid or missing API key"


def test_api_key_wrong_returns_401(client, api_key_enabled):
    r = client.get("/deals", headers={"X-API-Key": "nope"})
    assert r.status_code == 401


def test_api_key_correct_returns_200(client, api_key_enabled):
    r = client.get("/deals", headers={"X-API-Key": api_key_enabled})
    assert r.status_code == 200


def test_healthz_public_with_api_key_set(client, api_key_enabled):
    """/healthz must not require auth — Docker healthcheck has no header."""
    r = client.get("/healthz")
    assert r.status_code == 200


def test_analytics_requires_api_key(client, api_key_enabled):
    r = client.get("/analytics/market-summary?city=Miami&state=FL")
    assert r.status_code == 401


def test_analytics_with_api_key_returns_200(client, api_key_enabled):
    r = client.get(
        "/analytics/market-summary?city=Miami&state=FL",
        headers={"X-API-Key": api_key_enabled},
    )
    assert r.status_code == 200


def test_cors_preflight_no_key_required(client, api_key_enabled):
    """Browsers can't send custom headers on preflight OPTIONS — it must pass
    without X-API-Key, otherwise the browser errors before CORSMiddleware can
    respond and the real request never fires."""
    r = client.options(
        "/deals",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "X-API-Key",
        },
    )
    assert r.status_code == 200
    assert "access-control-allow-origin" in {k.lower() for k in r.headers}


def test_auth_disabled_by_default(client):
    """Without api_key_enabled fixture, settings.api_key is None → no auth."""
    r = client.get("/deals")
    assert r.status_code == 200
