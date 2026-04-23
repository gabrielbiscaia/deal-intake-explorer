"""Deals router.

Agent R fills in `GET /deals` (list with filters/sort/paginate).
Agent I extends with `POST /deals/import`.
The router object itself is stable and pre-registered in app.main — don't rename it.
"""
from typing import Any

from fastapi import APIRouter, Depends
from psycopg import Connection

from app.db import get_db
from app.schemas.deal import DealFilters, DealListOut
from app.schemas.import_ import ImportReport
from app.services.deals import list_deals
from app.services.import_deals import import_deals

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("", response_model=DealListOut)
def list_deals_endpoint(
    filters: DealFilters = Depends(),
    db: Connection = Depends(get_db),
):
    return list_deals(db, filters)


@router.post("/import", response_model=ImportReport)
def import_deals_endpoint(
    raw_rows: list[dict[str, Any]],
    db: Connection = Depends(get_db),
):
    return import_deals(db, raw_rows)
