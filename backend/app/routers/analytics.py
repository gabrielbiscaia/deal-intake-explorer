"""Analytics router.

Agent A fills in `GET /analytics/market-summary`.
The router object itself is stable and pre-registered in app.main — don't rename it.
"""
from fastapi import APIRouter, Depends, Query
from psycopg import Connection

from app.db import get_db
from app.schemas.analytics import MarketSummary
from app.services.analytics import market_summary

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/market-summary", response_model=MarketSummary)
def market_summary_endpoint(
    city: str = Query(...),
    state: str = Query(..., min_length=2, max_length=2),
    min_sqft: int | None = Query(None, ge=0),
    max_sqft: int | None = Query(None, ge=0),
    db: Connection = Depends(get_db),
):
    return market_summary(db, city, state, min_sqft, max_sqft)
