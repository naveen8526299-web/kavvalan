"""Application configuration loaded from environment variables."""

from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "KAAVAL"
    APP_ENV: str = "development"
    DEBUG: bool = False

    SECRET_KEY: str = "dev-only-insecure-secret-key-change-before-production-2027"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 1440

    DATABASE_URL: str = "sqlite:///./kaaval.db"

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    RATE_LIMIT_REQUESTS: int = 90
    RATE_LIMIT_WINDOW_SECONDS: int = 60

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.0-flash"

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "noreply@kaaval.app"
    SMTP_USE_TLS: bool = True

    BLOCKCHAIN_MODE: str = "mock"
    BLOCKCHAIN_RPC_URL: str = ""
    BLOCKCHAIN_CONTRACT_ADDRESS: str = ""
    BLOCKCHAIN_PRIVATE_KEY: str = ""

    MAX_QR_UPLOAD_BYTES: int = 5 * 1024 * 1024  # 5 MB

    SEED_DEMO_DATA: bool = True
    DEMO_ADMIN_EMAIL: str = "admin@kaaval.app"
    DEMO_ADMIN_PASSWORD: str = "KaavalAdmin!2027"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def is_sqlite(self) -> bool:
        return self.DATABASE_URL.startswith("sqlite")


@lru_cache
def get_settings() -> Settings:
    return Settings()
