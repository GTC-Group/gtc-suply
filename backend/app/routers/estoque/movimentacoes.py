"""
GTC Software — Movimentações Router
Endpoints for all stock movement types (Cart / Batch version).
"""

from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, Path
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from datetime import date

from app.core.database import get_db
from app.core.multitenant import tenant_filter
from app.core.permissions import require_permission
from app.models.stock import EstoqueMovimento, EstoqueMovimentoItem
from app.models.user import User
from app.schemas.stock import (
    MovimentoCreate, MovimentoResponse, MovimentoListResponse,
)
from app.services.estoque_service import (
    registrar_movimentacao, aceitar_transferencia
)
from app.utils.audit import log_audit

router = APIRouter()


@router.get("/", response_model=MovimentoListResponse)
async def list_movimentacoes(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=500),
    tipo: str | None = None,
    status: str | None = None,
    estoque_origem_id: UUID | None = None,
    estoque_destino_id: UUID | None = None,
    usuario_id: UUID | None = None,
    produto_id: UUID | None = None,
    data_inicio: date | None = None,
    data_fim: date | None = None,
    current_user: User = Depends(require_permission("estoque.entrada.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    query = tenant_filter(select(EstoqueMovimento), EstoqueMovimento)
    
    # Eager load relationships
    query = query.options(
        selectinload(EstoqueMovimento.estoque_origem),
        selectinload(EstoqueMovimento.estoque_destino),
        selectinload(EstoqueMovimento.fornecedor),
        selectinload(EstoqueMovimento.usuario),
        selectinload(EstoqueMovimento.itens).selectinload(EstoqueMovimentoItem.produto),
        selectinload(EstoqueMovimento.itens).selectinload(EstoqueMovimentoItem.localidade_origem),
        selectinload(EstoqueMovimento.itens).selectinload(EstoqueMovimentoItem.localidade_destino)
    )

    if tipo:
        query = query.where(EstoqueMovimento.tipo == tipo.upper())
    if status:
        query = query.where(EstoqueMovimento.status == status.upper())
    if estoque_origem_id:
        query = query.where(EstoqueMovimento.estoque_origem_id == estoque_origem_id)
    if estoque_destino_id:
        query = query.where(EstoqueMovimento.estoque_destino_id == estoque_destino_id)
    if usuario_id:
        query = query.where(EstoqueMovimento.usuario_id == usuario_id)
    if produto_id:
        query = query.where(EstoqueMovimento.itens.any(produto_id=produto_id))
    if data_inicio:
        query = query.where(func.date(EstoqueMovimento.data_movimento) >= data_inicio)
    if data_fim:
        query = query.where(func.date(EstoqueMovimento.data_movimento) <= data_fim)

    count_q = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_q)).scalar()

    query = query.order_by(EstoqueMovimento.data_movimento.desc())
    query = query.offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)

    movimentos = result.scalars().all()
    
    # Map to response. We map ORM objects directly since Pydantic uses from_attributes=True.
    # To populate "estoque_origem_nome", "usuario_nome", etc., we can let Pydantic extract them 
    # if we add properties to the SQLAlchemy model, OR we map manually here.
    
    response_items = []
    for m in movimentos:
        # Build the dict to pass to the Pydantic model
        m_dict = {
            "id": m.id,
            "tipo": m.tipo,
            "tipo_compra_descarte": m.tipo_compra_descarte,
            "estoque_origem_id": m.estoque_origem_id,
            "estoque_origem_nome": m.estoque_origem.nome if m.estoque_origem else None,
            "estoque_destino_id": m.estoque_destino_id,
            "estoque_destino_nome": m.estoque_destino.nome if m.estoque_destino else None,
            "numero_nota_fiscal": m.numero_nota_fiscal,
            "fornecedor_id": m.fornecedor_id,
            "fornecedor_nome": m.fornecedor.razao_social if m.fornecedor else None,
            "usuario_id": m.usuario_id,
            "usuario_nome": m.usuario.nome if m.usuario else None,
            "responsavel_retirada": m.responsavel_retirada,
            "motivo": m.motivo,
            "justificativa": m.justificativa,
            "status": m.status,
            "valor_total": m.valor_total,
            "data_movimento": m.data_movimento,
            "criado_em": m.criado_em,
            "itens": [
                {
                    "id": item.id,
                    "produto_id": item.produto_id,
                    "produto_nome": item.produto.nome if item.produto else None,
                    "quantidade": item.quantidade,
                    "lote": item.lote,
                    "validade": item.validade,
                    "valor_unitario": item.valor_unitario,
                    "valor_total": item.valor_total,
                    "localidade_origem_id": item.localidade_origem_id,
                    "localidade_origem_nome": item.localidade_origem.nome if item.localidade_origem else None,
                    "localidade_destino_id": item.localidade_destino_id,
                    "localidade_destino_nome": item.localidade_destino.nome if item.localidade_destino else None,
                }
                for item in m.itens
            ]
        }
        response_items.append(m_dict)

    return MovimentoListResponse(
        items=response_items,
        total=total, page=page, page_size=page_size,
    )


def _validate_movimento_tipo(data: MovimentoCreate, expected_tipo: str):
    if data.tipo != expected_tipo:
        raise HTTPException(status_code=400, detail=f"Tipo de movimentação deve ser {expected_tipo}")

@router.post("/entrada/", response_model=MovimentoResponse, status_code=201)
async def criar_entrada(
    data: MovimentoCreate,
    current_user: User = Depends(require_permission("estoque.entrada.criar")),
    db: AsyncSession = Depends(get_db),
):
    _validate_movimento_tipo(data, "ENTRADA")
    mov = await registrar_movimentacao(db, current_user.tenant_id, current_user.id, data)
    await db.commit()
    # Read endpoint logic handles returning the correct nested response, but for POST we can just return the ID
    # or the raw object since frontend might just redirect anyway. Pydantic from_attributes will do its best.
    return mov


@router.post("/saida/", response_model=MovimentoResponse, status_code=201)
async def criar_saida(
    data: MovimentoCreate,
    current_user: User = Depends(require_permission("estoque.saida.criar")),
    db: AsyncSession = Depends(get_db),
):
    _validate_movimento_tipo(data, "SAIDA")
    mov = await registrar_movimentacao(db, current_user.tenant_id, current_user.id, data)
    await db.commit()
    return mov


@router.post("/transferencia/", response_model=MovimentoResponse, status_code=201)
async def criar_transferencia(
    data: MovimentoCreate,
    current_user: User = Depends(require_permission("estoque.transferencia.criar")),
    db: AsyncSession = Depends(get_db),
):
    _validate_movimento_tipo(data, "TRANSFERENCIA")
    mov = await registrar_movimentacao(db, current_user.tenant_id, current_user.id, data)
    await db.commit()
    return mov


@router.post("/transferencia/{movimento_id}/aceitar/", response_model=MovimentoResponse)
async def confirmar_transferencia(
    movimento_id: UUID,
    current_user: User = Depends(require_permission("estoque.transferencia.criar")),
    db: AsyncSession = Depends(get_db),
):
    mov = await aceitar_transferencia(db, current_user.tenant_id, current_user.id, movimento_id)
    await log_audit(
        db, tenant_id=current_user.tenant_id, user_id=current_user.id,
        acao="estoque.transferencia.aceitar", entidade="EstoqueMovimento",
        dados_novos={"movimento_id": str(movimento_id)},
    )
    await db.commit()
    return mov


@router.post("/devolucao/", response_model=MovimentoResponse, status_code=201)
async def criar_devolucao(
    data: MovimentoCreate,
    current_user: User = Depends(require_permission("estoque.devolucao.criar")),
    db: AsyncSession = Depends(get_db),
):
    _validate_movimento_tipo(data, "DEVOLUCAO")
    mov = await registrar_movimentacao(db, current_user.tenant_id, current_user.id, data)
    await db.commit()
    return mov


@router.post("/ajuste/", response_model=MovimentoResponse, status_code=201)
async def criar_ajuste(
    data: MovimentoCreate,
    current_user: User = Depends(require_permission("estoque.ajuste.criar")),
    db: AsyncSession = Depends(get_db),
):
    _validate_movimento_tipo(data, "AJUSTE")
    mov = await registrar_movimentacao(db, current_user.tenant_id, current_user.id, data)
    await log_audit(
        db, tenant_id=current_user.tenant_id, user_id=current_user.id,
        acao="estoque.ajuste", entidade="EstoqueMovimento",
        dados_novos={"movimento_id": str(mov.id)},
    )
    await db.commit()
    return mov
