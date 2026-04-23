from pathlib import Path

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.config import settings

pool = ConnectionPool(
    conninfo=settings.database_url,
    min_size=1,
    max_size=10,
    kwargs={"row_factory": dict_row},
    open=False,
)


def get_db():
    """FastAPI dependency — yields a dict_row connection inside a transaction."""
    with pool.connection() as conn:
        with conn.transaction():
            yield conn


def init_db() -> None:
    """Idempotent schema load — schema.sql guards itself with DO-blocks + IF NOT EXISTS."""
    schema_path = Path(__file__).parent / "sql" / "schema.sql"
    with pool.connection() as conn, conn.cursor() as cur:
        cur.execute(schema_path.read_text())
