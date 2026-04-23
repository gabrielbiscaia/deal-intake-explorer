from psycopg.sql import SQL

SELECT_DEALS_BASE = SQL("""
    SELECT d.id,
           t.name AS tenant_name,
           p.street, p.city, p.state, p.zip,
           d.size_sqft, d.rent_psf, d.lease_type,
           d.start_date, d.term_months, d.source, d.created_at
    FROM deals d
    JOIN tenants t ON t.id = d.tenant_id
    JOIN properties p ON p.id = d.property_id
""")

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
