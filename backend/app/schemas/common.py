from pydantic import BaseModel


class RowError(BaseModel):
    """Per-row validation failure. Error codes, not free text — see app/normalize/errors.py."""

    index: int
    tenant: str | None = None
    errors: list[str]
