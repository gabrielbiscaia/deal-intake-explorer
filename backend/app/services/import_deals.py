"""Import orchestrator: normalize -> in-batch dedupe -> UPSERT tenant/property -> INSERT deal.

The caller (router) depends on `get_db`, which already opens a transaction per request,
so this function does NOT open another. If a single INSERT fails, the whole request
rolls back — that's the guarantee we want.
"""
from __future__ import annotations

import json

from psycopg import Connection

from app.normalize.deal import normalize_deal
from app.schemas.common import RowError
from app.schemas.deal import NormalizedDeal, RawDealIn
from app.schemas.import_ import ImportReport
from app.sql.queries.import_ import (
    INSERT_DEAL_SQL,
    UPSERT_PROPERTY_SQL,
    UPSERT_TENANT_SQL,
)
from app.utils.hashing import address_hash, dedupe_hash


def import_deals(conn: Connection, raw_rows: list[dict]) -> ImportReport:
    valid: list[NormalizedDeal] = []
    invalid: list[RowError] = []

    for index, row in enumerate(raw_rows):
        result = normalize_deal(RawDealIn(**row), index)
        if isinstance(result, RowError):
            invalid.append(result)
        else:
            valid.append(result)

    imported = 0
    skipped_duplicate = 0
    seen_hashes: set[str] = set()

    with conn.cursor() as cur:
        for nd in valid:
            dh = dedupe_hash(nd.tenant_name, nd.street, nd.city, nd.state, nd.start_date)
            if dh in seen_hashes:
                skipped_duplicate += 1
                continue
            seen_hashes.add(dh)

            cur.execute(
                UPSERT_TENANT_SQL,
                {
                    "name": nd.tenant_name,
                    "name_normalized": nd.tenant_name.strip().lower(),
                },
            )
            tenant_id = cur.fetchone()["id"]

            cur.execute(
                UPSERT_PROPERTY_SQL,
                {
                    "street": nd.street,
                    "city": nd.city,
                    "state": nd.state,
                    "zip": nd.zip,
                    "address_hash": address_hash(nd.street, nd.city, nd.state, nd.zip),
                },
            )
            property_id = cur.fetchone()["id"]

            cur.execute(
                INSERT_DEAL_SQL,
                {
                    "tenant_id": tenant_id,
                    "property_id": property_id,
                    "size_sqft": nd.size_sqft,
                    "rent_psf": nd.rent_psf,
                    "lease_type": nd.lease_type.value,
                    "start_date": nd.start_date,
                    "term_months": nd.term_months,
                    "source": nd.source,
                    "flags": json.dumps(nd.flags),
                    "dedupe_hash": dh,
                },
            )
            inserted = cur.fetchone()
            if inserted is None:
                skipped_duplicate += 1
            else:
                imported += 1

    return ImportReport(
        imported=imported,
        skipped_duplicate=skipped_duplicate,
        invalid=invalid,
    )
