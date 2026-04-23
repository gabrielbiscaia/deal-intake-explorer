-- Postgres schema for Deal Intake & Explorer.
-- Fully idempotent — safe to run via `psql -f schema.sql` or app.db.init_db().

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'lease_type') THEN
    CREATE TYPE lease_type AS ENUM ('NNN', 'GROSS', 'MODIFIED', 'UNKNOWN');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS tenants (
  id              SERIAL PRIMARY KEY,
  name            TEXT NOT NULL,
  name_normalized TEXT NOT NULL UNIQUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS properties (
  id           SERIAL PRIMARY KEY,
  street       TEXT NOT NULL,
  city         TEXT NOT NULL,
  state        CHAR(2) NOT NULL,
  zip          TEXT,
  address_hash CHAR(64) NOT NULL UNIQUE,   -- sha256 hex, computed by app/utils/hashing.py::address_hash
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_properties_city       ON properties (city);
CREATE INDEX IF NOT EXISTS ix_properties_state      ON properties (state);
CREATE INDEX IF NOT EXISTS ix_properties_city_state ON properties (city, state);

CREATE TABLE IF NOT EXISTS deals (
  id           SERIAL PRIMARY KEY,
  tenant_id    INT NOT NULL REFERENCES tenants(id),
  property_id  INT NOT NULL REFERENCES properties(id),
  size_sqft    INT NOT NULL,
  rent_psf     NUMERIC(10, 2),
  lease_type   lease_type NOT NULL,
  start_date   DATE NOT NULL,
  term_months  INT NOT NULL,
  source       TEXT,
  flags        JSONB NOT NULL DEFAULT '[]'::jsonb,
  dedupe_hash  CHAR(64) NOT NULL UNIQUE,   -- sha256 hex, computed by app/utils/hashing.py::dedupe_hash
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_deals_tenant_id   ON deals (tenant_id);
CREATE INDEX IF NOT EXISTS ix_deals_property_id ON deals (property_id);
CREATE INDEX IF NOT EXISTS ix_deals_size_sqft   ON deals (size_sqft);
CREATE INDEX IF NOT EXISTS ix_deals_rent_psf    ON deals (rent_psf);
CREATE INDEX IF NOT EXISTS ix_deals_lease_type  ON deals (lease_type);
CREATE INDEX IF NOT EXISTS ix_deals_created_at  ON deals (created_at);

-- Helps the window sort for the `is_outlier` z-score in GET /deals. Partial index
-- because window math ignores NULL rent and we never filter on it.
CREATE INDEX IF NOT EXISTS ix_deals_property_rent
  ON deals (property_id, rent_psf) WHERE rent_psf IS NOT NULL;
