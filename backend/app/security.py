"""Optional static API-key auth.

Opt-in: when `api_key` is unset in config, the dependency is a no-op so local
dev and tests keep working without surgery. When set, every request to a
protected router must carry `X-API-Key: <value>`.

CORS preflight (`OPTIONS`) is exempted — browsers don't send custom headers on
preflight, so requiring the key there would 401 before `CORSMiddleware` can
respond. `CORSMiddleware` normally intercepts preflight before router deps
fire, but the guard is belt-and-suspenders.
"""
import secrets
from typing import Annotated

from fastapi import Header, HTTPException, Request, status

from app.config import settings


async def require_api_key(
    request: Request,
    x_api_key: Annotated[str | None, Header(alias="X-API-Key")] = None,
) -> None:
    if request.method == "OPTIONS":
        return
    expected = settings.api_key
    # Empty string or None both mean "auth disabled" — avoids surprise 401s
    # when an env var is set but empty (e.g. docker-compose ${API_KEY:-}).
    if not expected:
        return
    # Constant-time compare: plain `==` short-circuits on the first mismatching
    # byte, leaking a prefix oracle via response-time differences.
    if not x_api_key or not secrets.compare_digest(x_api_key, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing API key",
            # RFC 7235 says a 401 should advertise the expected auth scheme.
            headers={"WWW-Authenticate": "ApiKey"},
        )
