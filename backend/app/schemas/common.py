from pydantic import BaseModel

from app.normalize.errors import ErrorCode


class RowError(BaseModel):
    """Per-row validation failure. See app/normalize/errors.py for the code set."""

    index: int
    tenant: str | None = None
    errors: list[ErrorCode]
