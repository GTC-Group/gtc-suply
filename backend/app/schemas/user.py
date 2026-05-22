"""
GTC Software — User Schemas
Pydantic models for user management endpoints.
"""

from pydantic import BaseModel, EmailStr
from typing import Optional
from uuid import UUID
from datetime import datetime


class UserBase(BaseModel):
    nome: str
    email: str


class UserCreate(UserBase):
    senha: str
    role: str = "USER"
    grupo_acesso_id: Optional[UUID] = None


class UserUpdate(BaseModel):
    nome: Optional[str] = None
    email: Optional[str] = None
    grupo_acesso_id: Optional[UUID] = None


class UserStatusUpdate(BaseModel):
    ativo: bool


class PasswordChange(BaseModel):
    senha_atual: str
    nova_senha: str
    confirmar_senha: str


class ProfileUpdate(BaseModel):
    nome: Optional[str] = None


class UserResponse(BaseModel):
    id: UUID
    tenant_id: Optional[UUID] = None
    nome: str
    email: str
    foto_perfil_url: Optional[str] = None
    ativo: bool
    role: str
    grupo_acesso_id: Optional[UUID] = None
    grupo_acesso_nome: Optional[str] = None
    criado_em: datetime

    class Config:
        from_attributes = True


class UserListResponse(BaseModel):
    items: list[UserResponse]
    total: int
    page: int
    page_size: int
