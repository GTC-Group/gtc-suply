"""
GTC Software — Estoque Localidades Router
CRUD operations for physical stock locations.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from app.core.database import get_db
from app.core.multitenant import tenant_filter
from app.core.permissions import require_permission
from app.models.stock import EstoqueLocalidade, Estoque
from app.models.user import User
from app.schemas.stock import (
    EstoqueLocalidadeCreate,
    EstoqueLocalidadeUpdate,
    EstoqueLocalidadeResponse,
)

router = APIRouter()


@router.get("/", response_model=list[EstoqueLocalidadeResponse])
async def list_localidades(
    estoque_id: str,
    ativo: bool = None,
    current_user: User = Depends(require_permission("estoque.localidades.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    """List localities for a specific physical stock."""
    try:
        uuid_obj = uuid.UUID(estoque_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="estoque_id inválido")

    # Verify if the physical stock exists for this tenant
    q_estoque = select(Estoque).where(
        Estoque.id == uuid_obj, 
        Estoque.tenant_id == current_user.tenant_id
    )
    result_estoque = await db.execute(q_estoque)
    if not result_estoque.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Estoque físico não encontrado")

    query = select(EstoqueLocalidade).where(
        EstoqueLocalidade.estoque_id == uuid_obj,
        EstoqueLocalidade.tenant_id == current_user.tenant_id
    )
    
    if ativo is not None:
        query = query.where(EstoqueLocalidade.ativo == ativo)
        
    query = query.order_by(EstoqueLocalidade.nome)

    result = await db.execute(query)
    return result.scalars().all()


@router.post("/", response_model=EstoqueLocalidadeResponse, status_code=status.HTTP_201_CREATED)
async def create_localidade(
    estoque_id: str,
    data: EstoqueLocalidadeCreate,
    current_user: User = Depends(require_permission("estoque.localidades.criar")),
    db: AsyncSession = Depends(get_db),
):
    """Create a new locality inside a physical stock."""
    try:
        uuid_obj = uuid.UUID(estoque_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="estoque_id inválido")

    # Verify physical stock
    q_estoque = select(Estoque).where(
        Estoque.id == uuid_obj, 
        Estoque.tenant_id == current_user.tenant_id
    )
    if not (await db.execute(q_estoque)).scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Estoque físico não encontrado")

    nova_localidade = EstoqueLocalidade(
        tenant_id=current_user.tenant_id,
        estoque_id=uuid_obj,
        nome=data.nome,
        ativo=True
    )
    
    db.add(nova_localidade)
    await db.commit()
    await db.refresh(nova_localidade)
    
    return nova_localidade


@router.put("/{localidade_id}/", response_model=EstoqueLocalidadeResponse)
async def update_localidade(
    localidade_id: str,
    data: EstoqueLocalidadeUpdate,
    current_user: User = Depends(require_permission("estoque.localidades.editar")),
    db: AsyncSession = Depends(get_db),
):
    """Update a locality."""
    try:
        uuid_obj = uuid.UUID(localidade_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="localidade_id inválido")

    query = select(EstoqueLocalidade).where(
        EstoqueLocalidade.id == uuid_obj,
        EstoqueLocalidade.tenant_id == current_user.tenant_id
    )
    result = await db.execute(query)
    localidade = result.scalar_one_or_none()

    if not localidade:
        raise HTTPException(status_code=404, detail="Localidade não encontrada")

    if data.nome is not None:
        localidade.nome = data.nome
    if data.ativo is not None:
        localidade.ativo = data.ativo

    await db.commit()
    await db.refresh(localidade)
    return localidade
