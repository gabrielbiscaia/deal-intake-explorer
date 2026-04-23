import logging
from contextlib import asynccontextmanager

import psycopg
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.db import init_db, pool
from app.routers import analytics, deals, health

log = logging.getLogger("deal_intake")


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Pool cleanup guarded by try/finally — if pool.wait() or init_db() raises
    # on startup, we still close the pool instead of leaking connections.
    pool.open()
    try:
        pool.wait()
        init_db()
        yield
    finally:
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
    """Keep raw DB errors out of HTTP responses. Stack goes to logs; client sees a shape."""
    log.exception("database error: %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "database error", "type": exc.__class__.__name__},
    )


app.include_router(health.router)
app.include_router(deals.router)
app.include_router(analytics.router)
