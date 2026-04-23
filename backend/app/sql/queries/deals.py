from psycopg.sql import SQL

# `is_outlier` uses z-score on avg + stddev_samp within each (city, state) partition
# with n>=5 and stddev>0 guards. Z>2 threshold. Simple, defensible; consistent with a
# roughly normal rent distribution. Window functions evaluate AFTER the WHERE clause,
# so outliers are computed relative to the filtered result — "outliers in what you're
# seeing," which matches user intent better than a fixed snapshot.
SELECT_DEALS_BASE = SQL("""
    SELECT d.id,
           t.name AS tenant_name,
           p.street, p.city, p.state, p.zip,
           d.size_sqft, d.rent_psf, d.lease_type,
           d.start_date, d.term_months, d.source, d.created_at,
           CASE
             WHEN d.rent_psf IS NULL THEN FALSE
             WHEN COUNT(d.rent_psf) OVER w < 5 THEN FALSE
             WHEN COALESCE(STDDEV_SAMP(d.rent_psf) OVER w, 0) = 0 THEN FALSE
             WHEN ABS(d.rent_psf - AVG(d.rent_psf) OVER w)
                  / STDDEV_SAMP(d.rent_psf) OVER w > 2 THEN TRUE
             ELSE FALSE
           END AS is_outlier
    FROM deals d
    JOIN tenants t ON t.id = d.tenant_id
    JOIN properties p ON p.id = d.property_id
""")

# WINDOW clause for SELECT_DEALS_BASE. Must be composed AFTER any WHERE and
# BEFORE ORDER BY per SQL grammar. Not needed for COUNT_DEALS_BASE (no window
# functions there).
WINDOW_CLAUSE = SQL(" WINDOW w AS (PARTITION BY p.city, p.state) ")

COUNT_DEALS_BASE = SQL("""
    SELECT count(*) AS n
    FROM deals d
    JOIN tenants t ON t.id = d.tenant_id
    JOIN properties p ON p.id = d.property_id
""")

SORT_COLUMNS = {
    "rent_psf":   SQL("d.rent_psf"),
    "size_sqft":  SQL("d.size_sqft"),
    "created_at": SQL("d.created_at"),
}
