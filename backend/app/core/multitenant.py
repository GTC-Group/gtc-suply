"""
GTC Software — Multitenant Middleware & Utilities
Ensures tenant isolation across all database queries.
"""

from contextvars import ContextVar
from uuid import UUID
from typing import Optional

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response
from jose import JWTError, jwt

from app.core.config import settings

# Context variable to hold the current tenant_id for the request
_tenant_id_ctx: ContextVar[Optional[str]] = ContextVar("tenant_id", default=None)
_user_role_ctx: ContextVar[Optional[str]] = ContextVar("user_role", default=None)


def get_current_tenant_id() -> Optional[str]:
    """Get the current tenant_id from request context."""
    return _tenant_id_ctx.get()


def set_current_tenant_id(tenant_id: Optional[str]):
    """Set the current tenant_id in request context."""
    return _tenant_id_ctx.set(tenant_id)


def get_current_user_role() -> Optional[str]:
    """Get the current user role from request context."""
    return _user_role_ctx.get()


# Paths that don't require tenant context
PUBLIC_PATHS = [
    "/api/health",
    "/api/auth/login",
    "/api/auth/refresh",
    "/api/auth/forgot-password",
    "/api/auth/reset-password",
    "/docs",
    "/redoc",
    "/openapi.json",
    "/uploads",
]


class TenantMiddleware(BaseHTTPMiddleware):
    """
    Middleware that extracts tenant_id from the JWT token
    and sets it in the request context for all downstream operations.
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        # Skip public paths
        path = request.url.path
        if any(path.startswith(p) for p in PUBLIC_PATHS):
            response = await call_next(request)
            return response

        # Try to extract tenant from JWT
        tenant_id = None
        user_role = None
        auth_header = request.headers.get("Authorization", "")

        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
            try:
                payload = jwt.decode(
                    token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
                )
                tenant_id = payload.get("tenant_id")
                user_role = payload.get("role")
            except JWTError:
                pass  # Let the auth dependency handle invalid tokens

        # Set context variables
        tenant_token = _tenant_id_ctx.set(tenant_id)
        role_token = _user_role_ctx.set(user_role)

        try:
            response = await call_next(request)
            return response
        finally:
            _tenant_id_ctx.reset(tenant_token)
            _user_role_ctx.reset(role_token)


def tenant_filter(query, model, allow_master: bool = False):
    """
    Apply tenant filter to a SQLAlchemy query.
    Must be called on every query that accesses tenant-scoped data.

    Args:
        query: The SQLAlchemy query/select statement
        model: The model class that has tenant_id column
        allow_master: If True, MASTER role users can see all tenants
    """
    tenant_id = get_current_tenant_id()
    user_role = get_current_user_role()

    # MASTER users can access all data when allowed
    if allow_master and user_role == "MASTER":
        return query

    if not tenant_id:
        # Force empty result if no tenant context
        return query.where(model.tenant_id == None)  # noqa: E711

    # Cast string tenant_id to UUID for proper comparison
    try:
        tenant_uuid = UUID(tenant_id) if isinstance(tenant_id, str) else tenant_id
    except (ValueError, AttributeError):
        # Invalid UUID format — force empty result
        return query.where(model.tenant_id == None)  # noqa: E711

    return query.where(model.tenant_id == tenant_uuid)
