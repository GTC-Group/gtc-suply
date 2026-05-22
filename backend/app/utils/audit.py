"""
GTC Software — Audit Utility
Helper functions for creating audit log entries.
"""

from uuid import UUID
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit_log import AuditLog


async def log_audit(
    db: AsyncSession,
    *,
    tenant_id: Optional[UUID],
    user_id: Optional[UUID],
    acao: str,
    entidade: str,
    entidade_id: Optional[str] = None,
    dados_anteriores: Optional[dict] = None,
    dados_novos: Optional[dict] = None,
    ip: Optional[str] = None,
):
    """Create an audit log entry."""
    log = AuditLog(
        tenant_id=tenant_id,
        user_id=user_id,
        acao=acao,
        entidade=entidade,
        entidade_id=entidade_id,
        dados_anteriores=dados_anteriores,
        dados_novos=dados_novos,
        ip=ip,
    )
    db.add(log)
    # Don't commit here — let the caller manage the transaction
