from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore")

    cors_origins: str = Field(
        default="http://127.0.0.1:4731,http://localhost:4731",
        validation_alias="CORS_ORIGINS",
    )
    anthropic_api_key: str = Field(default="", validation_alias="ANTHROPIC_API_KEY")
    anthropic_model: str = Field(
        default="claude-sonnet-4-5",
        validation_alias="ANTHROPIC_MODEL",
    )
    ai_provider: str = Field(default="auto", validation_alias="AI_PROVIDER")
    app_url: str = Field(default="http://127.0.0.1:4731", validation_alias="NEXT_PUBLIC_APP_URL")
    ai_timeout_seconds: float = Field(default=20, validation_alias="AI_TIMEOUT_SECONDS")
    ai_retries: int = Field(default=2, validation_alias="AI_RETRIES")
    rate_limit_per_minute: int = Field(default=20, validation_alias="RATE_LIMIT_PER_MINUTE")
    max_request_bytes: int = Field(default=80_000, validation_alias="MAX_REQUEST_BYTES")

    @property
    def cors_origin_list(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]


def get_settings() -> Settings:
    return Settings()
