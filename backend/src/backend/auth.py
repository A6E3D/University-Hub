import logging
from dataclasses import dataclass
from functools import lru_cache
from typing import Any
from uuid import UUID

import jwt
from fastapi import Header, HTTPException, status
from jwt import PyJWKClient

logger = logging.getLogger("backend.auth")

from backend.db_helper import get_settings

_JWKS_PATH = "/auth/v1/.well-known/jwks.json"
_EXPECTED_AUDIENCE = "authenticated"

_UNAUTHORIZED = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Invalid or expired token",
    headers={"WWW-Authenticate": "Bearer"},
)


@dataclass(frozen=True)
class AuthenticatedUser:
    id: UUID
    email: str | None


@lru_cache
def _get_jwks_client() -> PyJWKClient:
    settings = get_settings()
    return PyJWKClient(f"{settings.supabase_url}{_JWKS_PATH}")


def _decode_token(token: str) -> dict[str, Any]:
    settings = get_settings()

    # A token signed with the shared secret (HS256) is checked with it directly,
    # no JWKS lookup. Hosted Supabase signs with ES256/RS256 so it never takes
    # this path; the all-local Docker stack (docker-compose.yml) signs HS256.
    if settings.supabase_jwt_secret and jwt.get_unverified_header(token).get("alg") == "HS256":
        return jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience=_EXPECTED_AUDIENCE,
        )

    try:
        signing_key = _get_jwks_client().get_signing_key_from_jwt(token)
    except jwt.PyJWKClientError:
        # Fall back to the legacy shared-secret scheme, for Supabase
        # projects that haven't migrated to asymmetric signing keys.
        if not settings.supabase_jwt_secret:
            raise
        return jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience=_EXPECTED_AUDIENCE,
        )

    return jwt.decode(
        token,
        signing_key.key,
        algorithms=["ES256", "RS256"],
        audience=_EXPECTED_AUDIENCE,
    )


def get_current_user(authorization: str | None = Header(default=None)) -> AuthenticatedUser:
    """Verifies the Supabase access token and returns the caller's identity.

    This is the only place authorization happens - the frontend never talks
    to the database directly, it only ever carries the Supabase session
    token to this backend.
    """
    if authorization is None:
        logger.warning("Rejected request with no Authorization header")
        raise _UNAUTHORIZED

    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        logger.warning("Rejected request with malformed Authorization header: %r", scheme)
        raise _UNAUTHORIZED

    try:
        claims = _decode_token(token)
    except jwt.PyJWTError:
        logger.warning("Rejected request with invalid/expired token", exc_info=True)
        raise _UNAUTHORIZED from None

    logger.info("Authenticated request for user %s", claims.get("sub"))
    return AuthenticatedUser(id=UUID(claims["sub"]), email=claims.get("email"))
