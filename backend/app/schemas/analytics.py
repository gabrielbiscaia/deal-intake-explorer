from decimal import Decimal

from pydantic import BaseModel, create_model

from app.enums import LeaseType

# Derive bucket fields from the LeaseType enum — adding a new variant
# automatically gets a corresponding count field with default 0. No drift.
LeaseTypeBreakdown = create_model(
    "LeaseTypeBreakdown",
    **{lt.value: (int, 0) for lt in LeaseType},
)


class MarketSummary(BaseModel):
    deal_count: int
    avg_rent_psf: Decimal | None = None
    median_rent_psf: Decimal | None = None
    lease_type_breakdown: LeaseTypeBreakdown  # type: ignore[valid-type]
