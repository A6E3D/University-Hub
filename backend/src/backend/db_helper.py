from collections.abc import AsyncGenerator
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str
    environment: str = "development"
    cors_origins: str = "http://localhost:5173"

    supabase_url: str
    # Legacy HS256 shared secret - only needed as a fallback for Supabase
    # projects that haven't migrated to asymmetric JWT signing keys yet.
    supabase_jwt_secret: str | None = None

    # Comma-separated emails that become general admins (role='admin') when
    # their profile is created or next loaded - how the first admin exists.
    admin_emails: str = ""

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def admin_emails_list(self) -> list[str]:
        return [email.strip().lower() for email in self.admin_emails.split(",") if email.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


@lru_cache
def get_engine():
    settings = get_settings()
    return create_async_engine(
        settings.database_url,
        pool_pre_ping=True,
        # Supabase's transaction pooler (pgbouncer) doesn't support prepared
        # statements, and it already pools connections for us, so asyncpg's
        # own statement cache and pool must both be disabled.
        poolclass=NullPool,
        connect_args={"statement_cache_size": 0},
    )


@lru_cache
def get_sessionmaker() -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(get_engine(), expire_on_commit=False)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    session_factory = get_sessionmaker()
    async with session_factory() as session:
        yield session
