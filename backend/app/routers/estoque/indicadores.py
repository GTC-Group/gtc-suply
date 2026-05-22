"""
GTC Software — Indicadores de Estoque Router
Cálculos de giro, demanda e sugestão de ponto de pedido.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from app.core.database import get_db
from app.core.multitenant import tenant_filter
from app.core.permissions import require_permission
from app.models.stock import EstoqueProduto, EstoqueSaldo, EstoqueMovimento, EstoqueMovimentoItem
from app.models.tenant import Tenant
from app.models.user import User

router = APIRouter()

@router.get("/giro/")
async def get_indicadores_giro(
    dias: int = 30,
    search: str | None = None,
    fornecedor_id: str | None = None,
    estoque_id: str | None = None,
    current_user: User = Depends(require_permission("estoque.relatorios.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    tid = current_user.tenant_id
    hoje = datetime.now(timezone.utc)
    data_inicio = hoje - timedelta(days=dias)

    # 1. Buscar todos os produtos ativos
    produtos_q = select(EstoqueProduto).where(
        EstoqueProduto.tenant_id == tid,
        EstoqueProduto.ativo == True
    ).options(selectinload(EstoqueProduto.unidade_medida))
    
    if search:
        search_term = search.strip()
        produtos_q = produtos_q.where(
            (EstoqueProduto.nome.ilike(f"%{search_term}%")) |
            (EstoqueProduto.codigo_interno.ilike(f"%{search_term}%")) |
            (EstoqueProduto.codigo_barras.ilike(f"%{search_term}%"))
        )
        
    if fornecedor_id:
        produtos_q = produtos_q.where(EstoqueProduto.fornecedor_id == fornecedor_id)
        
    result = await db.execute(produtos_q)
    produtos = result.scalars().all()

    # 2. Buscar saldos totais por produto
    saldos_conds = [EstoqueSaldo.tenant_id == tid]
    if estoque_id:
        saldos_conds.append(EstoqueSaldo.estoque_id == estoque_id)
        
    saldos_q = select(
        EstoqueSaldo.produto_id,
        func.sum(EstoqueSaldo.quantidade_atual).label("total_saldo")
    ).where(and_(*saldos_conds)).group_by(EstoqueSaldo.produto_id)
    
    saldos_res = await db.execute(saldos_q)
    saldos_map = {row.produto_id: row.total_saldo for row in saldos_res}

    # 3. Calcular consumo (saídas) no período
    consumo_conds = [
        EstoqueMovimento.tenant_id == tid,
        EstoqueMovimento.tipo == "SAIDA",
        EstoqueMovimento.data_movimento >= data_inicio
    ]
    if estoque_id:
        consumo_conds.append(EstoqueMovimento.estoque_origem_id == estoque_id)
        
    consumo_q = select(
        EstoqueMovimentoItem.produto_id,
        func.sum(EstoqueMovimentoItem.quantidade).label("total_consumo")
    ).join(EstoqueMovimento).where(and_(*consumo_conds)).group_by(EstoqueMovimentoItem.produto_id)

    consumo_res = await db.execute(consumo_q)
    consumo_map = {row.produto_id: row.total_consumo for row in consumo_res}

    # 4. Montar resposta
    indicadores = []
    for p in produtos:
        saldo = saldos_map.get(p.id, Decimal("0"))
        consumo_total = consumo_map.get(p.id, Decimal("0"))
        consumo_diario = consumo_total / Decimal(str(dias))
        
        # Cobertura (dias)
        cobertura = None
        if consumo_diario > 0:
            cobertura = float(saldo / consumo_diario)

        indicadores.append({
            "id": p.id,
            "nome": p.nome,
            "unidade": p.unidade_medida.sigla if p.unidade_medida else "un",
            "saldo_atual": float(saldo),
            "consumo_periodo": float(consumo_total),
            "consumo_diario": float(round(consumo_diario, 4)),
            "cobertura_dias": round(cobertura, 1) if cobertura is not None else "∞",
            "ponto_pedido": float(p.ponto_pedido) if p.ponto_pedido else 0,
            "ponto_pedido_recomendado": float(p.ponto_pedido_recomendado) if p.ponto_pedido_recomendado else 0
        })

    return indicadores

@router.post("/recalcular-pontos/")
async def recalcular_pontos_pedido(
    dias_base: int = 90,
    current_user: User = Depends(require_permission("estoque.configuracoes.editar")),
    db: AsyncSession = Depends(get_db),
):
    tid = current_user.tenant_id
    
    # 1. Pegar Lead Time das configurações do Tenant
    tenant_q = select(Tenant).where(Tenant.id == tid)
    tenant = (await db.execute(tenant_q)).scalar_one()
    lead_time = tenant.configuracoes.get("lead_time_padrao", 7)
    
    hoje = datetime.now(timezone.utc)
    data_inicio = hoje - timedelta(days=dias_base)

    # 2. Calcular consumo médio por produto nos últimos dias_base
    consumo_q = select(
        EstoqueMovimentoItem.produto_id,
        func.sum(EstoqueMovimentoItem.quantidade).label("total_consumo")
    ).join(EstoqueMovimento).where(
        EstoqueMovimento.tenant_id == tid,
        EstoqueMovimento.tipo == "SAIDA",
        EstoqueMovimento.data_movimento >= data_inicio
    ).group_by(EstoqueMovimentoItem.produto_id)

    consumo_res = await db.execute(consumo_q)
    
    # 3. Atualizar cada produto com a nova recomendação
    count = 0
    for row in consumo_res:
        demanda_diaria = row.total_consumo / Decimal(str(dias_base))
        # Fórmula: (Demanda Diária * Lead Time) + 20% Margem de Segurança
        recomendacao = (demanda_diaria * Decimal(str(lead_time))) * Decimal("1.2")
        
        upd_q = select(EstoqueProduto).where(EstoqueProduto.id == row.produto_id)
        prod = (await db.execute(upd_q)).scalar_one()
        prod.ponto_pedido_recomendado = recomendacao
        prod.demanda = demanda_diaria
        count += 1

    await db.commit()
    return {"message": f"Cálculo concluído para {count} produtos.", "lead_time_usado": lead_time}

@router.post("/aceitar-recomendacao/{produto_id}")
async def aceitar_recomendacao(
    produto_id: str,
    current_user: User = Depends(require_permission("estoque.configuracoes.editar")),
    db: AsyncSession = Depends(get_db),
):
    tid = current_user.tenant_id
    q = select(EstoqueProduto).where(EstoqueProduto.id == produto_id, EstoqueProduto.tenant_id == tid)
    prod = (await db.execute(q)).scalar_one_or_none()
    
    if not prod:
        raise HTTPException(status_code=404, detail="Produto não encontrado")
    
    if prod.ponto_pedido_recomendado:
        prod.ponto_pedido = prod.ponto_pedido_recomendado
        await db.commit()
        return {"message": "Ponto de pedido atualizado com a recomendação."}
    
    raise HTTPException(status_code=400, detail="Não há recomendação para este produto")
