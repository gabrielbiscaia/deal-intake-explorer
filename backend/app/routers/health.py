from typing import Annotated

from fastapi import APIRouter, Depends
from psycopg import Connection

from app.db import get_db

router = APIRouter(tags=["health"])

DbDep = Annotated[Connection, Depends(get_db)]


@router.get("/healthz")
def healthz(db: DbDep) -> dict[str, str]:
    db.execute("SELECT 1")
    return {"status": "ok", "db": "ok"}
