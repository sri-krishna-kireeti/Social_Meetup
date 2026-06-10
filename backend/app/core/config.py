from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """
    Centralized configuration management.
    In development, settings are read from environment variables or a local .env file.
    In production/staging, secrets and credentials (e.g. DATABASE_URL) can be injected
    directly into the container environment (e.g. from Azure Key Vault or AWS Secrets Manager)
    without modifying the application code.
    """

    PROJECT_NAME: str = "Social Meetups MVP"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"

    # Database Settings
    # Reads DATABASE_URL environment variable; defaults to docker service endpoint
    DATABASE_URL: str = "postgresql+asyncpg://postgres:password@db:5432/social_meetup"

    # Redis Settings
    # Reads REDIS_URL environment variable; defaults to docker service endpoint
    REDIS_URL: str = "redis://redis:6379/0"

    # Security
    SECRET_KEY: str = "CHANGE_THIS_TO_A_SECURE_KEY_IN_PRODUCTION"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 8  # 8 days

    # Enable loading from a local .env file for local development convenience
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )


settings = Settings()
