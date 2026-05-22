"""
GTC Software — Tenant Config Router
Allows tenant admins to configure tenant-specific settings.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.permissions import require_permission
from app.models.tenant import Tenant
from app.models.user import User
from pydantic import BaseModel
from typing import Optional


router = APIRouter()


class TenantConfigUpdate(BaseModel):
    lead_time_padrao: Optional[int] = None
    # Add other tenant config fields here


class TenantConfigResponse(BaseModel):
    lead_time_padrao: int

    class Config:
        from_attributes = True


@router.get("/", response_model=TenantConfigResponse)
async def get_tenant_config(
    current_user: User = Depends(require_permission("configuracoes.gerais.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Tenant).where(Tenant.id == current_user.tenant_id))
    tenant = result.scalar_one_or_none()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")
        
    config = tenant.configuracoes or {}
    return {
        "lead_time_padrao": config.get("lead_time_padrao", 7)
    }


@router.put("/", response_model=TenantConfigResponse)
async def update_tenant_config(
    data: TenantConfigUpdate,
    current_user: User = Depends(require_permission("configuracoes.gerais.editar")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Tenant).where(Tenant.id == current_user.tenant_id))
    tenant = result.scalar_one_or_none()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")
        
    config = tenant.configuracoes or {}
    
    if data.lead_time_padrao is not None:
        config["lead_time_padrao"] = data.lead_time_padrao
        
    # Since JSONB updates sometimes don't trigger SQLAlchemy dirtiness unless replaced:
    tenant.configuracoes = dict(config)
    
    await db.commit()
    
    return {
        "lead_time_padrao": tenant.configuracoes.get("lead_time_padrao", 7)
    }
