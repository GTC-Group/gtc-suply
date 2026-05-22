"""
GTC Software — Access Groups Router
CRUD for permission groups per tenant.
"""

from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.core.security import get_current_user
from app.core.multitenant import tenant_filter
from app.core.permissions import require_permission, get_permissions_tree
from app.models.access_group import GrupoAcesso
from app.models.user import User
from app.schemas.access_group import (
    GrupoAcessoCreate, GrupoAcessoUpdate, GrupoAcessoResponse,
    GrupoAcessoListResponse, PermissionsTreeResponse,
)
from app.schemas.auth import MessageResponse
from app.utils.audit import log_audit

router = APIRouter()


@router.get("/permissions-tree", response_model=PermissionsTreeResponse)
async def get_available_permissions(
    current_user: User = Depends(require_permission("configuracoes.grupos.visualizar")),
):
    """Get all available permissions organized by module."""
    return PermissionsTreeResponse(modules=get_permissions_tree())


@router.get("/", response_model=GrupoAcessoListResponse)
async def list_groups(
    current_user: User = Depends(require_permission("configuracoes.grupos.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    """List all access groups for the current tenant."""
    query = tenant_filter(select(GrupoAcesso), GrupoAcesso)
    query = query.order_by(GrupoAcesso.nome)
    result = await db.execute(query)
    groups = result.scalars().all()

    count_q = tenant_filter(select(func.count(GrupoAcesso.id)), GrupoAcesso)
    total = (await db.execute(count_q)).scalar()

    return GrupoAcessoListResponse(
        items=[GrupoAcessoResponse.model_validate(g) for g in groups],
        total=total,
    )


@router.post("/", response_model=GrupoAcessoResponse, status_code=201)
async def create_group(
    data: GrupoAcessoCreate,
    current_user: User = Depends(require_permission("configuracoes.grupos.criar")),
    db: AsyncSession = Depends(get_db),
):
    """Create a new access group."""
    grupo = GrupoAcesso(
        tenant_id=current_user.tenant_id,
        nome=data.nome,
        descricao=data.descricao,
        permissoes=data.permissoes,
    )
    db.add(grupo)
    await log_audit(db, tenant_id=current_user.tenant_id, user_id=current_user.id,
                    acao="grupo.create", entidade="GrupoAcesso",
                    dados_novos={"nome": data.nome, "permissoes": data.permissoes})
    await db.commit()
    await db.refresh(grupo)
    return GrupoAcessoResponse.model_validate(grupo)


@router.put("/{group_id}", response_model=GrupoAcessoResponse)
async def update_group(
    group_id: UUID, data: GrupoAcessoUpdate,
    current_user: User = Depends(require_permission("configuracoes.grupos.editar")),
    db: AsyncSession = Depends(get_db),
):
    """Update an access group."""
    result = await db.execute(tenant_filter(
        select(GrupoAcesso).where(GrupoAcesso.id == group_id), GrupoAcesso
    ))
    grupo = result.scalar_one_or_none()
    if not grupo:
        raise HTTPException(status_code=404, detail="Grupo não encontrado")

    if data.nome is not None: grupo.nome = data.nome
    if data.descricao is not None: grupo.descricao = data.descricao
    if data.permissoes is not None: grupo.permissoes = data.permissoes

    await log_audit(db, tenant_id=current_user.tenant_id, user_id=current_user.id,
                    acao="grupo.update", entidade="GrupoAcesso", entidade_id=str(group_id))
    await db.commit()
    await db.refresh(grupo)
    return GrupoAcessoResponse.model_validate(grupo)


@router.delete("/{group_id}", response_model=MessageResponse)
async def delete_group(
    group_id: UUID,
    current_user: User = Depends(require_permission("configuracoes.grupos.excluir")),
    db: AsyncSession = Depends(get_db),
):
    """Delete an access group (only if no users are assigned)."""
    result = await db.execute(tenant_filter(
        select(GrupoAcesso).where(GrupoAcesso.id == group_id), GrupoAcesso
    ))
    grupo = result.scalar_one_or_none()
    if not grupo:
        raise HTTPException(status_code=404, detail="Grupo não encontrado")

    # Check if any users are assigned
    user_count = await db.execute(
        select(func.count(User.id)).where(User.grupo_acesso_id == group_id)
    )
    if user_count.scalar() > 0:
        raise HTTPException(status_code=400,
                            detail="Não é possível excluir: existem usuários vinculados a este grupo")

    await db.delete(grupo)
    await db.commit()
    return MessageResponse(message="Grupo de acesso excluído com sucesso.")
