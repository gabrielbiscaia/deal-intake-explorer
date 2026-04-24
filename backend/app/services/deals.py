from psycopg import Connection
from psycopg.sql import SQL, Composed

from app.schemas.deal import DealFilters, DealListOut, DealOut, LocationsOut
from app.sql.queries.deals import (
    COUNT_DEALS_BASE,
    LIST_LOCATIONS_SQL,
    SELECT_DEALS_BASE,
    SORT_COLUMNS,
    WINDOW_CLAUSE,
)


def _escape_like(value: str) -> str:
    """Escape SQL LIKE metacharacters so a user-supplied `search=%` doesn't
    match every row. Pairs with an `ESCAPE '\\\\'` clause in the query.
    """
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def list_deals(conn: Connection, filters: DealFilters) -> DealListOut:
    preds: list[SQL] = []
    params: list = []

    if filters.city is not None:
        preds.append(SQL("p.city ILIKE %s"))
        params.append(filters.city)

    if filters.state is not None:
        preds.append(SQL("p.state = %s"))
        params.append(filters.state.upper())

    if filters.min_sqft is not None:
        preds.append(SQL("d.size_sqft >= %s"))
        params.append(filters.min_sqft)

    if filters.max_sqft is not None:
        preds.append(SQL("d.size_sqft <= %s"))
        params.append(filters.max_sqft)

    if filters.min_rent_psf is not None:
        preds.append(SQL("d.rent_psf >= %s"))
        params.append(filters.min_rent_psf)

    if filters.max_rent_psf is not None:
        preds.append(SQL("d.rent_psf <= %s"))
        params.append(filters.max_rent_psf)

    if filters.lease_type is not None:
        preds.append(SQL("d.lease_type = %s"))
        params.append(filters.lease_type.value)

    if filters.search is not None:
        like = f"%{_escape_like(filters.search)}%"
        preds.append(
            SQL(
                "(t.name ILIKE %s ESCAPE '\\' "
                "OR p.street ILIKE %s ESCAPE '\\' "
                "OR p.city ILIKE %s ESCAPE '\\')"
            )
        )
        params.extend([like, like, like])

    where = (
        Composed([SQL(" WHERE "), SQL(" AND ").join(preds)])
        if preds
        else SQL("")
    )

    # NULLS LAST is a product decision — deals with unparseable rent should not
    # float to the top of a rent-sorted list, regardless of direction.
    direction = (
        SQL("ASC NULLS LAST") if filters.order == "asc" else SQL("DESC NULLS LAST")
    )
    order = Composed([
        SQL(" ORDER BY "),
        SORT_COLUMNS[filters.sort],
        SQL(" "),
        direction,
    ])

    limit_offset = SQL(" LIMIT %s OFFSET %s")
    page_params = [filters.page_size, (filters.page - 1) * filters.page_size]

    with conn.cursor() as cur:
        cur.execute(Composed([COUNT_DEALS_BASE, where]), params)
        total = cur.fetchone()["n"]

        cur.execute(
            Composed([SELECT_DEALS_BASE, where, WINDOW_CLAUSE, order, limit_offset]),
            params + page_params,
        )
        rows = cur.fetchall()

    return DealListOut(
        items=[DealOut.model_validate(r) for r in rows],
        total=total,
        page=filters.page,
        page_size=filters.page_size,
    )


def list_locations(conn: Connection) -> LocationsOut:
    """Distinct (state, city) pairs that currently have deals attached."""
    with conn.cursor() as cur:
        cur.execute(LIST_LOCATIONS_SQL)
        rows = cur.fetchall()

    grouped: dict[str, list[str]] = {}
    # Rows come back ordered by (state, city), so appending preserves sort.
    for row in rows:
        grouped.setdefault(row["state"], []).append(row["city"])
    return LocationsOut(states=grouped)
