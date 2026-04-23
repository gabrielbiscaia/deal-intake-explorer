from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolve to the repo root regardless of CWD. `.env` lives next to
# docker-compose.yml so host + docker workflows share one source of truth.
_REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_REPO_ROOT / ".env"),
        extra="ignore",
    )

    database_url: str
    api_key: str | None = None


settings = Settings()  # type: ignore[call-arg]
