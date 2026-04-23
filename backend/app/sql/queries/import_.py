"""SQL for the import pipeline — one statement per constant, `%s`-style placeholders only."""
from psycopg.sql import SQL

UPSERT_TENANT_SQL = SQL("""
    INSERT INTO tenants (name, name_normalized)
    VALUES (%(name)s, %(name_normalized)s)
    ON CONFLICT (name_normalized) DO UPDATE SET name = EXCLUDED.name
    RETURNING id
""")

UPSERT_PROPERTY_SQL = SQL("""
    INSERT INTO properties (street, city, state, zip, address_hash)
    VALUES (%(street)s, %(city)s, %(state)s, %(zip)s, %(address_hash)s)
    ON CONFLICT (address_hash) DO UPDATE SET street = EXCLUDED.street
    RETURNING id
""")

INSERT_DEAL_SQL = SQL("""
    INSERT INTO deals (
        tenant_id, property_id, size_sqft, rent_psf, lease_type,
        start_date, term_months, source, flags, dedupe_hash
    )
    VALUES (
        %(tenant_id)s, %(property_id)s, %(size_sqft)s, %(rent_psf)s, %(lease_type)s,
        %(start_date)s, %(term_months)s, %(source)s, %(flags)s, %(dedupe_hash)s
    )
    ON CONFLICT (dedupe_hash) DO NOTHING
    RETURNING id
""")
