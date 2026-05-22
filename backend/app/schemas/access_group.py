"""
GTC Software — Access Group Schemas
Pydantic models for access group/permission management.
"""

from pydantic import BaseModel
from typing import Optional
from uuid import UUID
from datetime import datetime


class GrupoAcessoCreate(BaseModel):
    nome: str
    descricao: Optional[str] = None
    permissoes: list[str] = []


class GrupoAcessoUpdate(BaseModel):
    nome: Optional[str] = None
    descricao: Optional[str] = None
    permissoes: Optional[list[str]] = None


class GrupoAcessoResponse(BaseModel):
    id: UUID
    tenant_id: UUID
    nome: str
    descricao: Optional[str] = None
    permissoes: list[str] = []
    criado_em: datetime

    class Config:
        from_attributes = True


class GrupoAcessoListResponse(BaseModel):
    items: list[GrupoAcessoResponse]
    total: int


class PermissionsTreeResponse(BaseModel):
    """Available permissions organized by module."""
    modules: dict
