from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.multitenant import tenant_filter
from app.core.permissions import require_permission
from app.models.stock import FamiliasProdutos
from app.models.user import User
from app.schemas.stock import FamiliaProdutoCreate, FamiliaProdutoUpdate, FamiliaProdutoResponse

router = APIRouter()

@router.get("/", response_model=list[FamiliaProdutoResponse])
async def list_familias(
    ativo: bool | None = None,
    current_user: User = Depends(require_permission("estoque.produtos.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    query = tenant_filter(select(FamiliasProdutos), FamiliasProdutos)
    if ativo is not None:
        query = query.where(FamiliasProdutos.ativo == ativo)
    
    query = query.order_by(FamiliasProdutos.nome)
    result = await db.execute(query)
    return result.scalars().all()

@router.post("/", response_model=FamiliaProdutoResponse, status_code=201)
async def create_familia(
    data: FamiliaProdutoCreate,
    current_user: User = Depends(require_permission("estoque.produtos.criar")),
    db: AsyncSession = Depends(get_db),
):
    familia = FamiliasProdutos(
        tenant_id=current_user.tenant_id,
        nome=data.nome
    )
    db.add(familia)
    await db.commit()
    await db.refresh(familia)
    return familia

@router.patch("/{familia_id}", response_model=FamiliaProdutoResponse)
async def update_familia(
    familia_id: UUID,
    data: FamiliaProdutoUpdate,
    current_user: User = Depends(require_permission("estoque.produtos.editar")),
    db: AsyncSession = Depends(get_db),
):
    query = tenant_filter(select(FamiliasProdutos), FamiliasProdutos).where(FamiliasProdutos.id == familia_id)
    result = await db.execute(query)
    familia = result.scalar_one_or_none()
    
    if not familia:
        raise HTTPException(status_code=404, detail="Família não encontrada")
        
    if data.nome is not None:
        familia.nome = data.nome
    if data.ativo is not None:
        familia.ativo = data.ativo
        
    await db.commit()
    await db.refresh(familia)
    return familia
