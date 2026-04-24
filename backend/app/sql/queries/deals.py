from psycopg.sql import SQL

# `is_outlier` uses z-score on avg + stddev_samp within each (city, state) partition
# with n>=5 and stddev>0 guards. Z>2 threshold. Simple, defensible; consistent with a
# roughly normal rent distribution.
#
# Cost invariant: window functions evaluate AFTER WHERE but BEFORE LIMIT/OFFSET, so
# cost scales with filtered-row count (not response size). A page-5 request still
# sorts every matching row to compute the partition stats. If this becomes a
# bottleneck, switch to a materialized snapshot refreshed on import, or a CTE that
# pre-aggregates stats over the full dataset (at the cost of the "outliers in what
# you're seeing" semantic).
SELECT_DEALS_BASE = SQL("""
    SELECT d.id,
           t.name AS tenant_name,
           p.street, p.city, p.state, p.zip,
           d.size_sqft, d.rent_psf, d.lease_type,
           d.start_date, d.term_months, d.source, d.created_at,
           CASE
             WHEN d.rent_psf IS NULL THEN FALSE
             WHEN COUNT(d.rent_psf) OVER w < 5 THEN FALSE
             -- STDDEV_SAMP is NULL for n=1 (not 0); coalesce before comparing
             -- so the guard catches single-value partitions before the divide.
             WHEN COALESCE(STDDEV_SAMP(d.rent_psf) OVER w, 0) = 0 THEN FALSE
             WHEN ABS(d.rent_psf - AVG(d.rent_psf) OVER w)
                  / STDDEV_SAMP(d.rent_psf) OVER w > 2 THEN TRUE
             ELSE FALSE
           END AS is_outlier
    FROM deals d
    JOIN tenants t ON t.id = d.tenant_id
    JOIN properties p ON p.id = d.property_id
""")

# WINDOW clause must be composed AFTER WHERE and BEFORE ORDER BY per SQL grammar.
WINDOW_CLAUSE = SQL(" WINDOW w AS (PARTITION BY p.city, p.state) ")

COUNT_DEALS_BASE = SQL("""
    SELECT count(*) AS n
    FROM deals d
    JOIN tenants t ON t.id = d.tenant_id
    JOIN properties p ON p.id = d.property_id
""")

SORT_COLUMNS = {
    "tenant_name": SQL("t.name"),
    "street":      SQL("p.street"),
    "city":        SQL("p.city"),
    "state":       SQL("p.state"),
    "size_sqft":   SQL("d.size_sqft"),
    "rent_psf":    SQL("d.rent_psf"),
    "lease_type":  SQL("d.lease_type"),
    "start_date":  SQL("d.start_date"),
    "source":      SQL("d.source"),
    "created_at":  SQL("d.created_at"),
}

# Distinct (state, city) pairs that actually have deals attached. Used by the
# market-summary form to populate cascading state → city pickers with only
# combinations that will produce non-empty results. INNER JOIN guards against
# orphaned properties; ORDER lets the service stream into a dict in one pass
# without a second sort.
LIST_LOCATIONS_SQL = SQL("""
    SELECT p.state, p.city
    FROM properties p
    JOIN deals d ON d.property_id = p.id
    GROUP BY p.state, p.city
    ORDER BY p.state, p.city
""")
