"""Analytics service — composes the market-summary SQL with Pydantic output."""
from decimal import ROUND_HALF_UP, Decimal

from psycopg import Connection

from app.schemas.analytics import LeaseTypeBreakdown, MarketSummary
from app.sql.queries.analytics import MARKET_SUMMARY_SQL

_TWO_PLACES = Decimal("0.01")


def _quantize(value) -> Decimal | None:
    """Pin response decimals to 2dp.

    Postgres NUMERIC round-trips at full precision ("43.00000...") and
    `percentile_cont` returns `double precision` (a Python float), so we coerce
    both to a 2dp Decimal before handing to Pydantic.
    """
    if value is None:
        return None
    if not isinstance(value, Decimal):
        value = Decimal(str(value))
    return value.quantize(_TWO_PLACES, rounding=ROUND_HALF_UP)


def market_summary(
    conn: Connection,
    city: str,
    state: str,
    min_sqft: int | None,
    max_sqft: int | None,
) -> MarketSummary:
    with conn.cursor() as cur:
        cur.execute(
            MARKET_SUMMARY_SQL,
            {
                "city": city,
                "state": state.upper(),
                "min_sqft": min_sqft,
                "max_sqft": max_sqft,
            },
        )
        row = cur.fetchone()

    raw = row["breakdown"] or {}
    breakdown = LeaseTypeBreakdown(
        NNN=raw.get("NNN", 0),
        GROSS=raw.get("GROSS", 0),
        MODIFIED=raw.get("MODIFIED", 0),
        UNKNOWN=raw.get("UNKNOWN", 0),
    )
    return MarketSummary(
        deal_count=row["deal_count"] or 0,
        avg_rent_psf=_quantize(row["avg_rent_psf"]),
        median_rent_psf=_quantize(row["median_rent_psf"]),
        lease_type_breakdown=breakdown,
    )
