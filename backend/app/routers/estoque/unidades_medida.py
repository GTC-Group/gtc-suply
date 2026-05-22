"""
GTC Software — Unidades de Medida Router
CRUD for measurement units.
"""

from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.multitenant import tenant_filter
from app.core.permissions import require_permission
from app.models.stock import UnidadeMedida
from app.models.user import User
from app.schemas.stock import UnidadeMedidaCreate, UnidadeMedidaUpdate, UnidadeMedidaResponse

router = APIRouter()


@router.get("/", response_model=list[UnidadeMedidaResponse])
async def list_unidades(
    current_user: User = Depends(require_permission("estoque.unidades.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    query = tenant_filter(select(UnidadeMedida), UnidadeMedida).order_by(UnidadeMedida.nome)
    result = await db.execute(query)
    return [UnidadeMedidaResponse.model_validate(u) for u in result.scalars().all()]


@router.post("/", response_model=UnidadeMedidaResponse, status_code=201)
async def create_unidade(
    data: UnidadeMedidaCreate,
    current_user: User = Depends(require_permission("estoque.unidades.criar")),
    db: AsyncSession = Depends(get_db),
):
    unidade = UnidadeMedida(tenant_id=current_user.tenant_id, nome=data.nome, sigla=data.sigla)
    db.add(unidade)
    await db.commit()
    await db.refresh(unidade)
    return UnidadeMedidaResponse.model_validate(unidade)


@router.put("/{unidade_id}", response_model=UnidadeMedidaResponse)
async def update_unidade(
    unidade_id: UUID, data: UnidadeMedidaUpdate,
    current_user: User = Depends(require_permission("estoque.unidades.editar")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(tenant_filter(
        select(UnidadeMedida).where(UnidadeMedida.id == unidade_id), UnidadeMedida
    ))
    unidade = result.scalar_one_or_none()
    if not unidade:
        raise HTTPException(status_code=404, detail="Unidade de medida não encontrada")
    if data.nome is not None: unidade.nome = data.nome
    if data.sigla is not None: unidade.sigla = data.sigla
    await db.commit()
    await db.refresh(unidade)
    return UnidadeMedidaResponse.model_validate(unidade)
