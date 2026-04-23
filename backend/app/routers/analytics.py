from typing import Annotated

from fastapi import APIRouter, Depends, Query
from psycopg import Connection

from app.db import get_db
from app.schemas.analytics import MarketSummary
from app.security import require_api_key
from app.services.analytics import market_summary

router = APIRouter(
    prefix="/analytics",
    tags=["analytics"],
    dependencies=[Depends(require_api_key)],
)

DbDep = Annotated[Connection, Depends(get_db)]


@router.get("/market-summary", response_model=MarketSummary)
def market_summary_endpoint(
    db: DbDep,
    city: Annotated[str, Query()],
    state: Annotated[str, Query(min_length=2, max_length=2)],
    min_sqft: Annotated[int | None, Query(ge=0)] = None,
    max_sqft: Annotated[int | None, Query(ge=0)] = None,
) -> MarketSummary:
    return market_summary(db, city, state, min_sqft, max_sqft)
