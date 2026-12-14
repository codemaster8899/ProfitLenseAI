from __future__ import annotations


class DomainError(Exception):
    """A business-rule failure the API can show to the user."""

    def __init__(
        self,
        code: str,
        *,
        message_key: str,
        details: dict[str, str] | None = None,
    ) -> None:
        super().__init__(code)
        self.code = code
        self.message_key = message_key
        self.details = details or {}
