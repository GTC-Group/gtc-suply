from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.multitenant import tenant_filter
from app.core.permissions import require_permission
from app.models.stock import TiposDescarte
from app.models.user import User
from app.schemas.stock import TipoDescarteCreate, TipoDescarteUpdate, TipoDescarteResponse

router = APIRouter()

@router.get("/", response_model=list[TipoDescarteResponse])
async def list_tipos_descarte(
    ativo: bool | None = None,
    current_user: User = Depends(require_permission("estoque.saida.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    query = tenant_filter(select(TiposDescarte), TiposDescarte)
    if ativo is not None:
        query = query.where(TiposDescarte.ativo == ativo)
    
    query = query.order_by(TiposDescarte.nome)
    result = await db.execute(query)
    return result.scalars().all()

@router.post("/", response_model=TipoDescarteResponse, status_code=201)
async def create_tipo_descarte(
    data: TipoDescarteCreate,
    current_user: User = Depends(require_permission("estoque.saida.criar")),
    db: AsyncSession = Depends(get_db),
):
    tipo = TiposDescarte(
        tenant_id=current_user.tenant_id,
        nome=data.nome
    )
    db.add(tipo)
    await db.commit()
    await db.refresh(tipo)
    return tipo

@router.patch("/{tipo_id}", response_model=TipoDescarteResponse)
async def update_tipo_descarte(
    tipo_id: UUID,
    data: TipoDescarteUpdate,
    current_user: User = Depends(require_permission("estoque.saida.criar")),
    db: AsyncSession = Depends(get_db),
):
    query = tenant_filter(select(TiposDescarte), TiposDescarte).where(TiposDescarte.id == tipo_id)
    result = await db.execute(query)
    tipo = result.scalar_one_or_none()
    
    if not tipo:
        raise HTTPException(status_code=404, detail="Tipo de descarte não encontrado")
        
    if data.nome is not None:
        tipo.nome = data.nome
    if data.ativo is not None:
        tipo.ativo = data.ativo
        
    await db.commit()
    await db.refresh(tipo)
    return tipo
