from fastapi import APIRouter, Depends
from psycopg import Connection

from app.db import get_db

router = APIRouter(tags=["health"])


@router.get("/healthz")
def healthz(db: Connection = Depends(get_db)) -> dict[str, str]:
    db.execute("SELECT 1")
    return {"status": "ok", "db": "ok"}
