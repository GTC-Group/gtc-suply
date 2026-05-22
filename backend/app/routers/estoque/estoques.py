"""
GTC Software — Estoques Físicos Router
CRUD for physical stock locations.
"""

from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.core.security import get_current_user
from app.core.multitenant import tenant_filter
from app.core.permissions import require_permission
from app.models.stock import Estoque
from app.models.user import User
from app.schemas.stock import EstoqueCreate, EstoqueUpdate, EstoqueResponse

router = APIRouter()


@router.get("/", response_model=list[EstoqueResponse])
async def list_estoques(
    current_user: User = Depends(require_permission("estoque.estoques.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    query = tenant_filter(select(Estoque), Estoque).order_by(Estoque.nome)
    result = await db.execute(query)
    return [EstoqueResponse.model_validate(e) for e in result.scalars().all()]


@router.post("/", response_model=EstoqueResponse, status_code=201)
async def create_estoque(
    data: EstoqueCreate,
    current_user: User = Depends(require_permission("estoque.estoques.criar")),
    db: AsyncSession = Depends(get_db),
):
    estoque = Estoque(tenant_id=current_user.tenant_id, nome=data.nome, descricao=data.descricao)
    db.add(estoque)
    await db.commit()
    await db.refresh(estoque)
    return EstoqueResponse.model_validate(estoque)


@router.put("/{estoque_id}/", response_model=EstoqueResponse)
async def update_estoque(
    estoque_id: UUID, data: EstoqueUpdate,
    current_user: User = Depends(require_permission("estoque.estoques.editar")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(tenant_filter(select(Estoque).where(Estoque.id == estoque_id), Estoque))
    estoque = result.scalar_one_or_none()
    if not estoque:
        raise HTTPException(status_code=404, detail="Estoque não encontrado")
    if data.nome is not None: estoque.nome = data.nome
    if data.descricao is not None: estoque.descricao = data.descricao
    if data.ativo is not None: estoque.ativo = data.ativo
    await db.commit()
    await db.refresh(estoque)
    return EstoqueResponse.model_validate(estoque)
