"""
GTC Software — Dashboard Estoque Router
KPIs, alerts, and chart data for the stock dashboard.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from sqlalchemy.orm import selectinload
from datetime import datetime, timezone, timedelta, date
from decimal import Decimal

from app.core.database import get_db
from app.core.multitenant import tenant_filter
from app.core.permissions import require_permission
from app.models.stock import EstoqueProduto, EstoqueSaldo, EstoqueMovimento, EstoqueMovimentoItem, Estoque, estoque_responsaveis
from app.models.user import User
from app.schemas.stock import DashboardStatsResponse, AlertaResponse

router = APIRouter()


@router.get("/stats/", response_model=DashboardStatsResponse)
async def get_dashboard_stats(
    current_user: User = Depends(require_permission("estoque.dashboard.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    tid = current_user.tenant_id

    # Total active products
    total_q = select(func.count(EstoqueProduto.id)).where(
        EstoqueProduto.tenant_id == tid, EstoqueProduto.ativo == True
    )
    total_produtos = (await db.execute(total_q)).scalar() or 0

    # Items below reorder point
    below_q = (
        select(func.count(func.distinct(EstoqueSaldo.produto_id)))
        .select_from(EstoqueSaldo)
        .join(EstoqueProduto, EstoqueSaldo.produto_id == EstoqueProduto.id)
        .where(
            EstoqueSaldo.tenant_id == tid,
            EstoqueProduto.ponto_pedido.isnot(None),
            EstoqueSaldo.quantidade_atual <= EstoqueProduto.ponto_pedido,
        )
    )
    abaixo_ponto = (await db.execute(below_q)).scalar() or 0

    # Losses this month
    now = datetime.now(timezone.utc)
    first_day = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    losses_q = select(func.count(EstoqueMovimento.id)).where(
        EstoqueMovimento.tenant_id == tid,
        EstoqueMovimento.tipo == "SAIDA",
        EstoqueMovimento.tipo_compra_descarte == "DESCARTE", # Assumindo que descarte é o indicador de perda
        EstoqueMovimento.data_movimento >= first_day,
    )
    perdas_mes = (await db.execute(losses_q)).scalar() or 0

    # Movements today
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    today_q = select(func.count(EstoqueMovimento.id)).where(
        EstoqueMovimento.tenant_id == tid,
        EstoqueMovimento.data_movimento >= today_start,
    )
    mov_hoje = (await db.execute(today_q)).scalar() or 0

    # Valores Financeiros
    
    # Entradas Hoje Valor
    entradas_val_q = select(func.sum(EstoqueMovimento.valor_total)).where(
        EstoqueMovimento.tenant_id == tid,
        EstoqueMovimento.tipo == "ENTRADA",
        EstoqueMovimento.data_movimento >= today_start,
    )
    entradas_hoje_valor = (await db.execute(entradas_val_q)).scalar() or Decimal('0.00')

    # Saídas Hoje Valor
    saidas_val_q = select(func.sum(EstoqueMovimento.valor_total)).where(
        EstoqueMovimento.tenant_id == tid,
        EstoqueMovimento.tipo == "SAIDA",
        EstoqueMovimento.data_movimento >= today_start,
    )
    saidas_hoje_valor = (await db.execute(saidas_val_q)).scalar() or Decimal('0.00')

    # Valor Total do Estoque Atual (Estimativa com base no último valor de entrada por produto)
    # Em um cenário real mais complexo, o Custo Médio ou PEPS seria rastreado individualmente
    # Para o MVP, faremos um cálculo simplificado ou retornaremos 0 se não houver dados.
    # Vamos pegar o saldo total * valor unitario maximo/recente por produto
    valor_estoque_atual = Decimal('0.00')
    try:
        # Pega saldos
        saldos_result = await db.execute(
            select(EstoqueSaldo.produto_id, func.sum(EstoqueSaldo.quantidade_atual))
            .where(EstoqueSaldo.tenant_id == tid)
            .group_by(EstoqueSaldo.produto_id)
        )
        saldos = saldos_result.all()
        
        if saldos:
            produto_ids = [s[0] for s in saldos]
            # Pega o último preço de entrada de cada produto
            last_price_q = select(
                EstoqueMovimentoItem.produto_id, 
                func.max(EstoqueMovimentoItem.valor_unitario)
            ).join(EstoqueMovimento).where(
                EstoqueMovimento.tipo == "ENTRADA",
                EstoqueMovimentoItem.produto_id.in_(produto_ids)
            ).group_by(EstoqueMovimentoItem.produto_id)
            
            prices_result = await db.execute(last_price_q)
            prices_map = {row[0]: row[1] for row in prices_result.all()}
            
            for produto_id, total_qty in saldos:
                price = prices_map.get(produto_id, Decimal('0.00'))
                valor_estoque_atual += total_qty * price
    except Exception as e:
        print(f"Erro ao calcular valor de estoque: {e}")
        valor_estoque_atual = Decimal('0.00')

    return DashboardStatsResponse(
        total_produtos=total_produtos,
        itens_abaixo_ponto_pedido=abaixo_ponto,
        perdas_mes=perdas_mes,
        movimentacoes_hoje=mov_hoje,
        valor_estoque_atual=valor_estoque_atual,
        entradas_hoje_valor=entradas_hoje_valor,
        saidas_hoje_valor=saidas_hoje_valor
    )


@router.get("/alertas/", response_model=list[AlertaResponse])
async def get_alertas(
    current_user: User = Depends(require_permission("estoque.dashboard.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    tid = current_user.tenant_id
    alertas = []

    # 1. Alertas de Saldo Crítico
    crit_q = (
        select(EstoqueSaldo)
        .join(EstoqueProduto, EstoqueSaldo.produto_id == EstoqueProduto.id)
        .where(
            EstoqueSaldo.tenant_id == tid,
            EstoqueProduto.ponto_pedido.isnot(None),
            EstoqueSaldo.quantidade_atual <= EstoqueProduto.ponto_pedido,
        )
    )
    crit_result = await db.execute(crit_q)
    
    # Agrupa por produto para o alerta
    crit_map = {}
    for s in crit_result.scalars().all():
        if s.produto_id not in crit_map:
            crit_map[s.produto_id] = {"nome": s.produto.nome if s.produto else "—", "qtd": Decimal('0'), "estoques": set()}
        crit_map[s.produto_id]["qtd"] += s.quantidade_atual
        if s.estoque:
            crit_map[s.produto_id]["estoques"].add(s.estoque.nome)
            
    for pid, data in crit_map.items():
        alertas.append(AlertaResponse(
            tipo="saldo_critico",
            produto_id=pid,
            produto_nome=data["nome"],
            estoque_nome=", ".join(data["estoques"]),
            valor=str(data["qtd"]),
            severidade="alta" if data["qtd"] <= 0 else "media",
        ))

    # 2. Alertas de Transferências Pendentes (Apenas se o usuário for responsável pelo destino)
    # Descobre os estoques que o usuário é responsável
    estoques_resp_q = select(estoque_responsaveis.c.estoque_id).where(
        estoque_responsaveis.c.user_id == current_user.id
    )
    estoques_resp_res = await db.execute(estoques_resp_q)
    meus_estoques_ids = [r[0] for r in estoques_resp_res.all()]
    
    # Se for MASTER, pode ver tudo (opcional). Para manter as regras, exigimos que esteja na lista
    if current_user.role == "MASTER":
        # Pega todos
        transf_q = select(EstoqueMovimento).options(selectinload(EstoqueMovimento.estoque_destino), selectinload(EstoqueMovimento.usuario)).where(
            EstoqueMovimento.tenant_id == tid,
            EstoqueMovimento.tipo == "TRANSFERENCIA",
            EstoqueMovimento.status == "PENDENTE"
        )
    else:
        if meus_estoques_ids:
            transf_q = select(EstoqueMovimento).options(selectinload(EstoqueMovimento.estoque_destino), selectinload(EstoqueMovimento.usuario)).where(
                EstoqueMovimento.tenant_id == tid,
                EstoqueMovimento.tipo == "TRANSFERENCIA",
                EstoqueMovimento.status == "PENDENTE",
                EstoqueMovimento.estoque_destino_id.in_(meus_estoques_ids)
            )
        else:
            transf_q = None

    if transf_q is not None:
        transf_res = await db.execute(transf_q)
        for mov in transf_res.scalars().all():
            alertas.append(AlertaResponse(
                tipo="transferencia",
                estoque_nome=mov.estoque_destino.nome if mov.estoque_destino else "—",
                severidade="alta",
                movimento_id=mov.id,
                data_transferencia=mov.data_movimento,
                usuario_remetente=mov.usuario.nome if mov.usuario else "—"
            ))

    # 3. Alertas de Importação Pendente
    pendentes_q = select(func.count(EstoqueProduto.id)).where(
        EstoqueProduto.tenant_id == tid,
        EstoqueProduto.importacao_pendente == True
    )
    pendentes_qtd = (await db.execute(pendentes_q)).scalar() or 0
    if pendentes_qtd > 0:
        # Use tipo="validade" or custom. Let's use custom "importacao" or just pass it as generic.
        # AlertaResponse doesn't strictly enum 'tipo'.
        alertas.append(AlertaResponse(
            tipo="importacao_pendente",
            produto_nome=f"{pendentes_qtd} produtos aguardando vinculação",
            severidade="media",
            valor=str(pendentes_qtd)
        ))

    return alertas


@router.get("/consumo/")
async def get_consumo_por_periodo(
    dias: int = 30,
    current_user: User = Depends(require_permission("estoque.dashboard.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    """Chart data: daily consumption over the last N days."""
    tid = current_user.tenant_id
    start_date = datetime.now(timezone.utc) - timedelta(days=dias)

    query = (
        select(
            func.date(EstoqueMovimento.data_movimento).label("dia"),
            func.count(EstoqueMovimento.id).label("total"),
        )
        .where(
            EstoqueMovimento.tenant_id == tid,
            EstoqueMovimento.tipo == "SAIDA",
            EstoqueMovimento.data_movimento >= start_date,
        )
        .group_by(func.date(EstoqueMovimento.data_movimento))
        .order_by(func.date(EstoqueMovimento.data_movimento))
    )
    result = await db.execute(query)
    rows = result.all()
    return [{"dia": str(r.dia), "total": r.total} for r in rows]
