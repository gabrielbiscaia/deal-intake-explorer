from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Any, Literal

from pydantic import BaseModel, Field, StringConstraints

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


class _DealCore(BaseModel):
    """Shared fields between the normalizer's output and the API's response.

    Single source of truth — change a field here and both NormalizedDeal and
    DealOut stay in sync.
    """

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


class NormalizedDeal(_DealCore):
    """Strict output of the normalization pipeline — canonical types."""

    flags: list[str] = []


class DealOut(_DealCore):
    """API response shape for a single deal."""

    id: int
    created_at: datetime
    # Required (no default): all deals queries compute this server-side. A
    # missing value indicates a query regression, not a client omission.
    is_outlier: bool = Field(
        description=(
            "True when `rent_psf` is >2 standard deviations from the mean of its "
            "(city, state) partition. Requires at least 5 deals with non-null rent "
            "in the same partition and non-zero stddev. Computed per query, after "
            "filters are applied — so filters reshape the comparison set."
        ),
    )


class DealListOut(BaseModel):
    items: list[DealOut]
    total: int
    page: int
    page_size: int


class LocationsOut(BaseModel):
    """Available state → cities map, derived from deals that currently exist.

    Empty dict means no deals have been imported yet. Cities inside each state
    come back pre-sorted so the frontend can render them verbatim.
    """

    states: dict[str, list[str]]


_State = Annotated[str, StringConstraints(min_length=2, max_length=2)]


class DealFilters(BaseModel):
    city: str | None = None
    state: _State | None = None
    min_sqft: int | None = Field(default=None, ge=0)
    max_sqft: int | None = Field(default=None, ge=0)
    min_rent_psf: Decimal | None = Field(default=None, ge=0)
    max_rent_psf: Decimal | None = Field(default=None, ge=0)
    lease_type: LeaseType | None = None
    search: str | None = None
    sort: Literal[
        "tenant_name",
        "street",
        "city",
        "state",
        "size_sqft",
        "rent_psf",
        "lease_type",
        "start_date",
        "source",
        "created_at",
    ] = "created_at"
    order: Literal["asc", "desc"] = "desc"
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=25, ge=1, le=100)
    # Note: inverted ranges (min > max) are not rejected — they simply produce
    # zero results, which is the expected database semantic. Explicit validation
    # would need a FastAPI exception handler for ValidationError from Depends(),
    # which isn't worth the ceremony for this UX guard.
