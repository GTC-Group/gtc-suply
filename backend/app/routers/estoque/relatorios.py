"""
GTC Software — Relatórios Router
Report generation and export (CSV/PDF) for stock data.
"""

import csv
import io
from uuid import UUID
from datetime import date
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.multitenant import tenant_filter
from app.core.permissions import require_permission
from app.models.stock import EstoqueMovimento, EstoqueSaldo, EstoqueProduto, EstoqueMovimentoItem
from app.models.user import User

router = APIRouter()


@router.get("/movimentacoes/")
async def relatorio_movimentacoes(
    data_inicio: date | None = None,
    data_fim: date | None = None,
    tipo: str | None = None,
    produto_id: UUID | None = None,
    current_user: User = Depends(require_permission("estoque.relatorios.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    """Report: movement history with filters."""
    query = tenant_filter(select(EstoqueMovimento), EstoqueMovimento)
    query = query.options(
        selectinload(EstoqueMovimento.estoque_origem),
        selectinload(EstoqueMovimento.estoque_destino),
        selectinload(EstoqueMovimento.usuario),
        selectinload(EstoqueMovimento.itens).selectinload(EstoqueMovimentoItem.produto)
    )

    if tipo:
        query = query.where(EstoqueMovimento.tipo == tipo.upper())
    if produto_id:
        query = query.where(EstoqueMovimento.itens.any(produto_id=produto_id))
    if data_inicio:
        query = query.where(func.date(EstoqueMovimento.data_movimento) >= data_inicio)
    if data_fim:
        query = query.where(func.date(EstoqueMovimento.data_movimento) <= data_fim)
    query = query.order_by(EstoqueMovimento.data_movimento.desc()).limit(500)
    result = await db.execute(query)
    movs = result.scalars().all()
    
    rows = []
    for m in movs:
        for i in m.itens:
            rows.append({
                "data": str(m.data_movimento), 
                "tipo": m.tipo, 
                "subtipo": m.tipo_compra_descarte or m.motivo or "—",
                "produto": i.produto.nome if i.produto else "—",
                "quantidade": str(i.quantidade),
                "origem": m.estoque_origem.nome if m.estoque_origem else "—",
                "destino": m.estoque_destino.nome if m.estoque_destino else "—",
                "usuario": m.usuario.nome if m.usuario else "—",
                "nf": m.numero_nota_fiscal or "—",
                "lote": i.lote or "—", 
                "status": m.status,
            })
    return rows


@router.get("/saldos/")
async def relatorio_saldos(
    estoque_id: UUID | None = None,
    lote: str | None = None,
    validade: date | None = None,
    current_user: User = Depends(require_permission("estoque.relatorios.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    """Report: current balances per product/location."""
    query = tenant_filter(select(EstoqueSaldo), EstoqueSaldo)
    if estoque_id:
        query = query.where(EstoqueSaldo.estoque_id == estoque_id)
    if lote:
        query = query.where(EstoqueSaldo.lote == lote)
    if validade:
        query = query.where(EstoqueSaldo.validade == validade)
    result = await db.execute(query)
    saldos = result.scalars().all()
    return [
        {
            "produto": s.produto.nome if s.produto else "—",
            "estoque": s.estoque.nome if s.estoque else "—",
            "lote": s.lote or "UNICO",
            "validade": str(s.validade) if s.validade else None,
            "quantidade": str(s.quantidade_atual),
            "atualizado": str(s.atualizado_em),
        }
        for s in saldos
    ]


@router.get("/perdas/")
async def relatorio_perdas(
    data_inicio: date | None = None,
    data_fim: date | None = None,
    current_user: User = Depends(require_permission("estoque.relatorios.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    """Report: losses and expired items."""
    query = tenant_filter(select(EstoqueMovimento), EstoqueMovimento)
    query = query.where(EstoqueMovimento.tipo_compra_descarte == "DESCARTE")
    query = query.options(selectinload(EstoqueMovimento.itens).selectinload(EstoqueMovimentoItem.produto))
    if data_inicio:
        query = query.where(func.date(EstoqueMovimento.data_movimento) >= data_inicio)
    if data_fim:
        query = query.where(func.date(EstoqueMovimento.data_movimento) <= data_fim)
    query = query.order_by(EstoqueMovimento.data_movimento.desc())
    result = await db.execute(query)
    movs = result.scalars().all()

    rows = []
    for m in movs:
        for i in m.itens:
            rows.append({
                "data": str(m.data_movimento), "tipo": m.tipo_compra_descarte or "DESCARTE",
                "produto": i.produto.nome if i.produto else "—",
                "quantidade": str(i.quantidade),
                "motivo": m.motivo or "—", "justificativa": m.justificativa or "—",
            })
    return rows


@router.get("/exportar/csv/")
async def exportar_csv(
    tipo_relatorio: str = Query("movimentacoes"),
    data_inicio: date | None = None,
    data_fim: date | None = None,
    current_user: User = Depends(require_permission("estoque.relatorios.exportar")),
    db: AsyncSession = Depends(get_db),
):
    """Export report data as CSV file."""
    query = tenant_filter(select(EstoqueMovimento), EstoqueMovimento)
    query = query.options(
        selectinload(EstoqueMovimento.estoque_origem),
        selectinload(EstoqueMovimento.estoque_destino),
        selectinload(EstoqueMovimento.usuario),
        selectinload(EstoqueMovimento.itens).selectinload(EstoqueMovimentoItem.produto)
    )
    if data_inicio:
        query = query.where(func.date(EstoqueMovimento.data_movimento) >= data_inicio)
    if data_fim:
        query = query.where(func.date(EstoqueMovimento.data_movimento) <= data_fim)
    query = query.order_by(EstoqueMovimento.data_movimento.desc()).limit(1000)
    result = await db.execute(query)
    movs = result.scalars().all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Data", "Tipo", "Subtipo", "Produto", "Quantidade",
                     "Origem", "Destino", "Usuário", "NF", "Lote", "Status"])
    for m in movs:
        for i in m.itens:
            writer.writerow([
                str(m.data_movimento), m.tipo, m.tipo_compra_descarte or m.motivo or "",
                i.produto.nome if i.produto else "", str(i.quantidade),
                m.estoque_origem.nome if m.estoque_origem else "",
                m.estoque_destino.nome if m.estoque_destino else "",
                m.usuario.nome if m.usuario else "",
                m.numero_nota_fiscal or "", i.lote or "", m.status,
            ])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=relatorio_{tipo_relatorio}.csv"},
    )
