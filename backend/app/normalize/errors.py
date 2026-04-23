"""Locked error codes emitted by the normalization pipeline.

These strings are a public contract: they show up in RowError payloads
and in NormalizedDeal.flags, and the frontend/tests key off them.
Do not rename without coordinating across the stack.
"""

SIZE_UNPARSEABLE = "size_unparseable"
RENT_UNPARSEABLE = "rent_unparseable"
ADDRESS_MISSING = "address_missing"
ADDRESS_UNPARSEABLE = "address_unparseable"
START_DATE_INVALID = "start_date_invalid"
TERM_MONTHS_INVALID = "term_months_invalid"
TENANT_MISSING = "tenant_missing"
