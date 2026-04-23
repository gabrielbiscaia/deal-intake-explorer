-- Runs once on a fresh Postgres volume (docker-entrypoint-initdb.d convention).
-- Creates the `deals_test` database used by `backend/tests/` alongside the
-- default `deals` database. If you nuke the pgdata volume, this re-runs.
CREATE DATABASE deals_test OWNER deals;
