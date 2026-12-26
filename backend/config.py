from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Literal

from pydantic import SecretStr

class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file='.env',
        env_file_encoding='utf-8',
    )
    CLOUD_NAME: str
    API_KEY: SecretStr
    API_SECRET: SecretStr
    CLOUDINARY_URL: SecretStr    
    REDIS_URL: SecretStr
    
    max_image_upload_size_bytes: int = 5 * 1024 * 1024  # 5MB
    job_ttl_seconds: int = 60 * 60 * 24 # jobs TTL 24 hours
    
    ML_SERVICE_URL: str

    # Postgres, async driver: postgresql+asyncpg://user:password@host:5432/dbname
    DATABASE_URL: SecretStr
    database_echo: bool = False  # log every SQL statement (local debugging only)
    database_pool_size: int = 5
    database_max_overflow: int = 10

    # Auth sessions (opaque token in an httpOnly cookie, hashed in the sessions table)
    session_cookie_name: str = "senexa_session"
    session_ttl_days: int = 30
    session_cookie_secure: bool = True  # set SESSION_COOKIE_SECURE=false for http://localhost
    session_cookie_domain: str | None = None

    # Rate limiting for auth endpoints. "memory" is per-process: local dev and tests only.
    rate_limit_backend: Literal["redis", "memory"] = "redis"

settings = Settings() #type: ignore