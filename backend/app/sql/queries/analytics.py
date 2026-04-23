"""Analytics SQL.

Single-round-trip CTE aggregating the scoped deal set by city/state (+ optional
sqft bounds) into count, avg, median (`percentile_cont(0.5)`), and a lease-type
breakdown emitted as a JSON object keyed by `lease_type::text`.
"""
from psycopg.sql import SQL

MARKET_SUMMARY_SQL = SQL("""
    WITH scoped AS (
        SELECT d.rent_psf, d.lease_type
        FROM deals d
        JOIN properties p ON p.id = d.property_id
        WHERE p.city ILIKE %(city)s
          AND p.state = %(state)s
          AND (%(min_sqft)s::int IS NULL OR d.size_sqft >= %(min_sqft)s::int)
          AND (%(max_sqft)s::int IS NULL OR d.size_sqft <= %(max_sqft)s::int)
    )
    SELECT
      (SELECT count(*) FROM scoped) AS deal_count,
      (SELECT avg(rent_psf) FROM scoped WHERE rent_psf IS NOT NULL) AS avg_rent_psf,
      (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY rent_psf)
         FROM scoped WHERE rent_psf IS NOT NULL) AS median_rent_psf,
      (SELECT jsonb_object_agg(lease_type::text, n) FROM (
         SELECT lease_type, count(*) AS n FROM scoped GROUP BY lease_type
      ) s) AS breakdown
""")
