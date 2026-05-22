"""
GTC Software — Fornecedores Router
CRUD for suppliers.
"""

from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.multitenant import tenant_filter
from app.core.permissions import require_permission
from app.models.stock import Fornecedor
from app.models.user import User
from app.schemas.stock import FornecedorCreate, FornecedorUpdate, FornecedorResponse

router = APIRouter()


@router.get("/", response_model=list[FornecedorResponse])
async def list_fornecedores(
    search: str | None = None,
    current_user: User = Depends(require_permission("estoque.fornecedores.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    query = tenant_filter(select(Fornecedor), Fornecedor)
    if search:
        query = query.where(
            (Fornecedor.razao_social.ilike(f"%{search}%")) |
            (Fornecedor.nome_fantasia.ilike(f"%{search}%")) |
            (Fornecedor.cnpj.ilike(f"%{search}%"))
        )
    query = query.order_by(Fornecedor.razao_social)
    result = await db.execute(query)
    return [FornecedorResponse.model_validate(f) for f in result.scalars().all()]


@router.post("/", response_model=FornecedorResponse, status_code=201)
async def create_fornecedor(
    data: FornecedorCreate,
    current_user: User = Depends(require_permission("estoque.fornecedores.criar")),
    db: AsyncSession = Depends(get_db),
):
    forn = Fornecedor(tenant_id=current_user.tenant_id, **data.model_dump())
    db.add(forn)
    await db.commit()
    await db.refresh(forn)
    return FornecedorResponse.model_validate(forn)


@router.put("/{forn_id}", response_model=FornecedorResponse)
async def update_fornecedor(
    forn_id: UUID, data: FornecedorUpdate,
    current_user: User = Depends(require_permission("estoque.fornecedores.editar")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(tenant_filter(select(Fornecedor).where(Fornecedor.id == forn_id), Fornecedor))
    forn = result.scalar_one_or_none()
    if not forn:
        raise HTTPException(status_code=404, detail="Fornecedor não encontrado")
    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(forn, key, value)
    await db.commit()
    await db.refresh(forn)
    return FornecedorResponse.model_validate(forn)
