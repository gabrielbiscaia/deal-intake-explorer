from typing import Annotated, Any

from fastapi import APIRouter, Depends
from psycopg import Connection

from app.db import get_db
from app.schemas.deal import DealFilters, DealListOut, LocationsOut
from app.schemas.import_ import ImportReport
from app.security import require_api_key
from app.services.deals import list_deals, list_locations
from app.services.import_deals import import_deals

router = APIRouter(
    prefix="/deals",
    tags=["deals"],
    dependencies=[Depends(require_api_key)],
)

DbDep = Annotated[Connection, Depends(get_db)]
FiltersDep = Annotated[DealFilters, Depends()]


@router.get("", response_model=DealListOut)
def list_deals_endpoint(filters: FiltersDep, db: DbDep) -> DealListOut:
    return list_deals(db, filters)


@router.get("/locations", response_model=LocationsOut)
def list_locations_endpoint(db: DbDep) -> LocationsOut:
    return list_locations(db)


@router.post("/import", response_model=ImportReport)
def import_deals_endpoint(raw_rows: list[dict[str, Any]], db: DbDep) -> ImportReport:
    return import_deals(db, raw_rows)
