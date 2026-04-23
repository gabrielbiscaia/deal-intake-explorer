"""Tests for optional static API-key auth.

The key is unset by default (fixture `client` doesn't touch `settings.api_key`),
so existing tests stay green. These tests opt-in via `monkeypatch` on
`settings.api_key` to simulate a production config where auth is enabled.

NOTE: `api_key_enabled` mutates the module-level `settings` singleton. Safe
under serial pytest (monkeypatch teardown restores) and under pytest-xdist
(each worker is a separate process with its own `settings` module). Unsafe
only if tests in a single process run concurrently on threads.
"""
import asyncio
from unittest.mock import Mock

import pytest
from fastapi import HTTPException, Request

from app.config import settings
from app.security import require_api_key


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


def test_analytics_wrong_key_returns_401(client, api_key_enabled):
    r = client.get(
        "/analytics/market-summary?city=Miami&state=FL",
        headers={"X-API-Key": "not-the-key"},
    )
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


def test_options_request_bypasses_auth_in_dep(api_key_enabled):
    """Directly exercise the `request.method == "OPTIONS"` branch in
    `require_api_key`. In the full stack, CORSMiddleware handles preflight
    before dependencies fire, so a routing-level test never reaches this branch.
    This unit test pins the in-dep guard as a belt-and-suspenders safeguard
    against future refactors that drop CORSMiddleware or wire the dep into a
    different app."""
    request = Mock(spec=Request)
    request.method = "OPTIONS"
    # No header, but method=OPTIONS → should return without raising.
    asyncio.run(require_api_key(request, x_api_key=None))


def test_401_includes_www_authenticate_header(client, api_key_enabled):
    """RFC 7235 says 401 responses must advertise the auth scheme."""
    r = client.get("/deals")
    assert r.status_code == 401
    assert r.headers.get("WWW-Authenticate") == "ApiKey"


def test_non_options_without_key_still_401(api_key_enabled):
    """Sanity: the OPTIONS bypass doesn't apply to GET — confirms the branch
    returns only for OPTIONS, not as a blanket bypass."""
    request = Mock(spec=Request)
    request.method = "GET"
    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(require_api_key(request, x_api_key=None))
    assert exc_info.value.status_code == 401
