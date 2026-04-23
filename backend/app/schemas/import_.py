from pydantic import BaseModel

from app.schemas.common import RowError


class ImportReport(BaseModel):
    imported: int
    skipped_duplicate: int
    invalid: list[RowError]
