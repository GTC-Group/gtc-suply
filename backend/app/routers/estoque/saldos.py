"""
GTC Software — Saldos Router
Real-time balance queries per product and stock location.
"""

from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.multitenant import tenant_filter
from app.core.permissions import require_permission
from app.models.stock import EstoqueSaldo, EstoqueProduto, Estoque, EstoqueLocalidade
from app.models.user import User
from app.schemas.stock import SaldoResponse
from sqlalchemy import func

router = APIRouter()


@router.get("/", response_model=list[SaldoResponse])
async def list_saldos(
    produto_id: UUID | None = None,
    estoque_id: UUID | None = None,
    localidade_id: UUID | None = None,
    current_user: User = Depends(require_permission("estoque.produtos.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    """Get current balances, optionally filtered by product or location.
       If localidade_id is not provided, sums up the quantities for the same stock/lote.
    """
    if localidade_id:
        query = select(EstoqueSaldo).where(EstoqueSaldo.tenant_id == current_user.tenant_id)
        if produto_id:
            query = query.where(EstoqueSaldo.produto_id == produto_id)
        if estoque_id:
            query = query.where(EstoqueSaldo.estoque_id == estoque_id)
        query = query.where(EstoqueSaldo.localidade_id == localidade_id)
        
        result = await db.execute(query)
        saldos = result.scalars().all()
        return [
            SaldoResponse(
                id=s.id, produto_id=s.produto_id,
                produto_nome=s.produto.nome if s.produto else None,
                estoque_id=s.estoque_id,
                estoque_nome=s.estoque.nome if s.estoque else None,
                localidade_id=s.localidade_id,
                localidade_nome=s.localidade.nome if s.localidade else None,
                lote=s.lote,
                validade=s.validade,
                quantidade_atual=s.quantidade_atual, atualizado_em=s.atualizado_em,
            )
            for s in saldos
        ]
    else:
        # Aggregate by produto, estoque, lote, validade
        query = select(
            EstoqueSaldo.produto_id,
            EstoqueProduto.nome.label("produto_nome"),
            EstoqueSaldo.estoque_id,
            Estoque.nome.label("estoque_nome"),
            EstoqueSaldo.lote,
            EstoqueSaldo.validade,
            func.sum(EstoqueSaldo.quantidade_atual).label("quantidade_atual"),
            func.max(EstoqueSaldo.atualizado_em).label("atualizado_em")
        ).join(EstoqueProduto, EstoqueSaldo.produto_id == EstoqueProduto.id)\
         .join(Estoque, EstoqueSaldo.estoque_id == Estoque.id)\
         .where(EstoqueSaldo.tenant_id == current_user.tenant_id)
        
        if produto_id:
            query = query.where(EstoqueSaldo.produto_id == produto_id)
        if estoque_id:
            query = query.where(EstoqueSaldo.estoque_id == estoque_id)
            
        query = query.group_by(
            EstoqueSaldo.produto_id,
            EstoqueProduto.nome,
            EstoqueSaldo.estoque_id,
            Estoque.nome,
            EstoqueSaldo.lote,
            EstoqueSaldo.validade
        )
        
        result = await db.execute(query)
        rows = result.all()
        return [
            SaldoResponse(
                id=produto_id or estoque_id or current_user.tenant_id, # dummy ID since it's aggregated
                produto_id=r.produto_id,
                produto_nome=r.produto_nome,
                estoque_id=r.estoque_id,
                estoque_nome=r.estoque_nome,
                localidade_id=None,
                localidade_nome=None,
                lote=r.lote,
                validade=r.validade,
                quantidade_atual=r.quantidade_atual, 
                atualizado_em=r.atualizado_em,
            )
            for r in rows
        ]
