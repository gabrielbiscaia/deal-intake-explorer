import logging
from contextlib import asynccontextmanager

import psycopg
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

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


app.include_router(health.router)
app.include_router(deals.router)
app.include_router(analytics.router)
