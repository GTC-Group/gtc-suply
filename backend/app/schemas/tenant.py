"""
GTC Software — Tenant Schemas
Pydantic models for tenant management.
"""

from pydantic import BaseModel
from typing import Optional
from uuid import UUID
from datetime import datetime, date


class TenantCreate(BaseModel):
    nome: str
    slug: str
    plano: str = "free"


class TenantUpdate(BaseModel):
    nome: Optional[str] = None
    plano: Optional[str] = None
    ativo: Optional[bool] = None
    validade_acesso: Optional[date] = None
    configuracoes: Optional[dict] = None
    master_password: Optional[str] = None


class TenantResponse(BaseModel):
    id: UUID
    nome: str
    slug: str
    plano: str
    ativo: bool
    criado_em: datetime
    validade_acesso: Optional[date] = None
    configuracoes: Optional[dict] = None

    class Config:
        from_attributes = True


class TenantListResponse(BaseModel):
    items: list[TenantResponse]
    total: int


class TenantAdminCreate(BaseModel):
    """Create the first admin user for a tenant."""
    nome: str
    email: str
    senha: str
