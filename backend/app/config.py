from functools import lru_cache
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "MILO AI Gateway"
    environment: str = "development"
    secret_key: str = "dev-only-change-me"
    database_url: str = "sqlite:///./milo.db"
    cors_origins: str = "http://localhost:3000"
    cookie_secure: bool = False
    access_token_minutes: int = 60 * 24
    allow_first_user_admin: bool = True
    bootstrap_admin_email: str | None = None

    # Social login (all optional; a provider is enabled only when both its
    # client id and secret are set). See docs/OAUTH.md.
    frontend_url: str = "https://milo-ai-gateway-three.vercel.app"
    google_client_id: str | None = None
    google_client_secret: str | None = None
    facebook_client_id: str | None = None
    facebook_client_secret: str | None = None
    instagram_client_id: str | None = None
    instagram_client_secret: str | None = None
    x_client_id: str | None = None
    x_client_secret: str | None = None

    nvidia_api_key: str | None = None
    nvidia_base_url: str = "https://integrate.api.nvidia.com/v1"
    provider_timeout_seconds: float = 120.0
    provider_max_retries: int = 2
    sync_models_on_startup: bool = False
    allow_unverified_tool_calling: bool = False
    allow_unverified_streaming: bool = True
    allow_unverified_vision: bool = False

    default_rate_limit_per_minute: int = 60
    auth_rate_limit_per_minute: int = 20
    max_request_bytes: int = 10 * 1024 * 1024

    @field_validator("database_url")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        # Managed Postgres providers (Neon, Vercel) hand out postgres:// or
        # postgresql:// URLs; SQLAlchemy would pick psycopg2, but we ship
        # psycopg3, so pin the driver explicitly.
        if value.startswith("postgres://"):
            return "postgresql+psycopg://" + value[len("postgres://"):]
        if value.startswith("postgresql://"):
            return "postgresql+psycopg://" + value[len("postgresql://"):]
        return value

    @field_validator("nvidia_base_url", "frontend_url")
    @classmethod
    def strip_slash(cls, value: str) -> str:
        return value.rstrip("/")

    def oauth_credentials(self, provider: str) -> tuple[str, str] | None:
        client_id = getattr(self, f"{provider}_client_id", None)
        client_secret = getattr(self, f"{provider}_client_secret", None)
        if client_id and client_secret:
            return client_id, client_secret
        return None

    @property
    def cors_origin_list(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]

    def validate_production(self) -> None:
        if self.environment.lower() == "production" and self.secret_key == "dev-only-change-me":
            raise RuntimeError("SECRET_KEY must be set in production")
        if self.environment.lower() == "production" and self.database_url.startswith("sqlite"):
            raise RuntimeError("DATABASE_URL must point to PostgreSQL in production")


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.validate_production()
    return settings
