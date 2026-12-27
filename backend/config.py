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

    # Website base URL, used to build links in emails (verify email, reset password).
    frontend_url: str = "http://localhost:3000"

    # Email. "console" prints messages to the log (local dev); "smtp" sends them.
    email_backend: Literal["console", "smtp"] = "console"
    email_from: str = "SENEXA <no-reply@senexa.local>"
    smtp_host: str = "localhost"
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: SecretStr | None = None
    smtp_starttls: bool = True  # STARTTLS on 587; set false and use port 465 for implicit TLS
    smtp_ssl: bool = False

    # Try-ons. A try-on still unfinished after tryon_timeout_minutes is marked failed and
    # refunded (covers a crashed worker or a hung ML call).
    tryon_timeout_minutes: int = 10
    tryon_max_active_per_user: int = 2
    tryon_ml_timeout_seconds: float = 180.0

    # Developer API (/api/v1). Requests per minute per key, and try-ons per hour per key.
    # API try-ons may run more at once than the website's tryon_max_active_per_user.
    api_requests_per_minute: int = 120
    api_tryons_per_hour: int = 300
    api_max_active_tryons: int = 5
    # Usage charts count days in this time zone. API request logs older than
    # api_usage_retention_days are deleted.
    usage_timezone: str = "Asia/Karachi"
    api_usage_retention_days: int = 90

    # Free credits every account gets once, when its email is verified (1 credit = 1 try-on).
    signup_bonus_credits: int = 3

    # Google sign-in (OAuth client of type "Web application" in Google Cloud). Leave unset to
    # hide the button. Authorised redirect URI: {FRONTEND_URL}/api/auth/google/callback
    google_client_id: str | None = None
    google_client_secret: SecretStr | None = None

    # Rate limiting for auth endpoints. "memory" is per-process: local dev and tests only.
    rate_limit_backend: Literal["redis", "memory"] = "redis"

settings = Settings() #type: ignore