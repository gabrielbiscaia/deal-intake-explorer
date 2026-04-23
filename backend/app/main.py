import logging
from contextlib import asynccontextmanager

import psycopg
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from app.config import settings
from app.db import init_db, pool
from app.routers import analytics, deals, health

log = logging.getLogger("deal_intake")


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Pool cleanup guarded by try/finally — if pool.wait() or init_db() raises
    # on startup, we still close the pool instead of leaking connections.
    log.info("opening connection pool")
    pool.open()
    try:
        try:
            pool.wait()
            log.info("loading schema")
            init_db()
            # Make auth posture visible in logs — "no API_KEY configured" and
            # "API_KEY accidentally empty" look identical at runtime otherwise.
            if settings.api_key is None:
                log.info("api-key auth: DISABLED (API_KEY env unset)")
            elif settings.api_key == "":
                log.warning(
                    "api-key auth: DISABLED (API_KEY env is empty string — "
                    "check for a broken ${API_KEY:-} expansion in your .env)"
                )
            else:
                log.info("api-key auth: ENABLED (X-API-Key required on /deals and /analytics)")
            log.info("startup complete")
        except Exception:
            # Without this, the stack trace from pool.wait()/init_db() still
            # surfaces via uvicorn's default handler but with no app-specific
            # context. Logging explicitly names this as a startup failure and
            # attaches the "deal_intake" logger for filtering.
            log.exception("startup failed")
            raise
        yield
    finally:
        log.info("closing connection pool")
        pool.close()


app = FastAPI(title="Deal Intake", lifespan=lifespan)

# Dev-only CORS — frontend runs on Vite (5173) or similar. Tighten for prod.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(psycopg.Error)
async def psycopg_error_handler(request: Request, exc: psycopg.Error) -> JSONResponse:
    """Keep raw DB errors out of HTTP responses. Stack + SQLSTATE go to logs."""
    sqlstate = getattr(exc, "sqlstate", None)
    log.exception(
        "database error: %s %s sqlstate=%s",
        request.method,
        request.url.path,
        sqlstate,
    )
    return JSONResponse(
        status_code=500,
        content={
            "detail": "database error",
            "type": exc.__class__.__name__,
            "sqlstate": sqlstate,
        },
    )


@app.exception_handler(ValidationError)
async def pydantic_validation_handler(
    request: Request, exc: ValidationError
) -> JSONResponse:
    """Response-model drift (e.g. SQL dropped `is_outlier`) otherwise surfaces
    as a bare FastAPI 500 with no useful body. Log full detail and return a
    structured error so operators see which field failed validation."""
    log.exception(
        "response validation error: %s %s",
        request.method,
        request.url.path,
    )
    return JSONResponse(
        status_code=500,
        content={
            "detail": "response validation error",
            "errors": exc.errors(),
        },
    )


app.include_router(health.router)
app.include_router(deals.router)
app.include_router(analytics.router)
