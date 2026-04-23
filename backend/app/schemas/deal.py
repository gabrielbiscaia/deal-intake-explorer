from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.enums import LeaseType


class RawDealIn(BaseModel):
    """Intentionally permissive — raw input is untrusted, normalized downstream."""

    tenant: Any = None
    address: Any = None
    size: Any = None
    rent: Any = None
    lease_type: Any = None
    start_date: Any = None
    term_months: Any = None
    source: Any = None


class NormalizedDeal(BaseModel):
    """Strict output of the normalization pipeline — canonical types."""

    tenant_name: str
    street: str
    city: str
    state: str
    zip: str | None = None
    size_sqft: int
    rent_psf: Decimal | None = None
    lease_type: LeaseType
    start_date: date
    term_months: int
    source: str | None = None
    flags: list[str] = []


class DealOut(BaseModel):
    id: int
    tenant_name: str
    street: str
    city: str
    state: str
    zip: str | None = None
    size_sqft: int
    rent_psf: Decimal | None = None
    lease_type: LeaseType
    start_date: date
    term_months: int
    source: str | None = None
    created_at: datetime


class DealListOut(BaseModel):
    items: list[DealOut]
    total: int
    page: int
    page_size: int


class DealFilters(BaseModel):
    city: str | None = None
    state: str | None = None
    min_sqft: int | None = Field(default=None, ge=0)
    max_sqft: int | None = Field(default=None, ge=0)
    min_rent_psf: Decimal | None = Field(default=None, ge=0)
    max_rent_psf: Decimal | None = Field(default=None, ge=0)
    lease_type: LeaseType | None = None
    search: str | None = None
    sort: Literal["rent_psf", "size_sqft", "created_at"] = "created_at"
    order: Literal["asc", "desc"] = "desc"
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=25, ge=1, le=100)
