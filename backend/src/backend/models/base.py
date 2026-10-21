from datetime import datetime

from sqlalchemy import Column, DateTime, Table, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    """Shared declarative base for all ORM models."""


# A minimal stand-in for Supabase's own `auth.users` table - it already
# exists in the database (Supabase manages it), this just registers its
# `id` column in our metadata so the FK on `users.id` can resolve. Table
# creation always skips the "auth" schema (see `app_tables()`) so this stub
# is never targeted.
auth_users = Table(
    "users",
    Base.metadata,
    Column("id", UUID(as_uuid=True), primary_key=True),
    schema="auth",
)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


def check_in(column: str, values: tuple[str, ...]) -> str:
    """SQL for a CheckConstraint restricting `column` to `values`."""
    quoted = ", ".join(f"'{value}'" for value in values)
    return f"{column} IN ({quoted})"
