from decimal import Decimal

from pydantic import BaseModel


class LeaseTypeBreakdown(BaseModel):
    NNN: int = 0
    GROSS: int = 0
    MODIFIED: int = 0
    UNKNOWN: int = 0


class MarketSummary(BaseModel):
    deal_count: int
    avg_rent_psf: Decimal | None = None
    median_rent_psf: Decimal | None = None
    lease_type_breakdown: LeaseTypeBreakdown
