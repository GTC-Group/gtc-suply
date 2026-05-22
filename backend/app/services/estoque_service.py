"""
GTC Software — Estoque Service
Core business logic for inventory management.
"""

from uuid import UUID
from decimal import Decimal
from datetime import datetime, timezone, date
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from fastapi import HTTPException, status

from app.models.stock import EstoqueSaldo, EstoqueMovimento, EstoqueMovimentoItem
from app.schemas.stock import MovimentoCreate


async def get_or_create_saldo(
    db: AsyncSession, tenant_id: UUID, produto_id: UUID, estoque_id: UUID, lote: str, validade: date = None, localidade_id: UUID = None
) -> EstoqueSaldo:
    """Get existing balance or create a new one with zero quantity for a specific Lot."""
    lote = lote or "UNICO"
    result = await db.execute(
        select(EstoqueSaldo).where(
            EstoqueSaldo.tenant_id == tenant_id,
            EstoqueSaldo.produto_id == produto_id,
            EstoqueSaldo.estoque_id == estoque_id,
            EstoqueSaldo.localidade_id == localidade_id,
            EstoqueSaldo.lote == lote,
        )
    )
    saldo = result.scalar_one_or_none()
    if not saldo:
        saldo = EstoqueSaldo(
            tenant_id=tenant_id,
            produto_id=produto_id,
            estoque_id=estoque_id,
            localidade_id=localidade_id,
            lote=lote,
            validade=validade,
            quantidade_atual=Decimal("0"),
        )
        db.add(saldo)
        await db.flush()
    return saldo


async def registrar_movimentacao(
    db: AsyncSession, tenant_id: UUID, user_id: UUID, data: MovimentoCreate
) -> EstoqueMovimento:
    """
    Registra uma movimentação em lote (carrinho) com N itens.
    Atualiza os saldos de cada lote automaticamente.
    """
    status_movimento = "PENDENTE" if data.tipo == "TRANSFERENCIA" else "CONCLUIDO"
    
    movimento = EstoqueMovimento(
        tenant_id=tenant_id,
        tipo=data.tipo,
        tipo_compra_descarte=data.tipo_compra_descarte,
        estoque_origem_id=data.estoque_origem_id,
        estoque_destino_id=data.estoque_destino_id,
        numero_nota_fiscal=data.numero_nota_fiscal,
        fornecedor_id=data.fornecedor_id,
        usuario_id=user_id,
        responsavel_retirada=data.responsavel_retirada,
        motivo=data.motivo,
        justificativa=data.justificativa,
        valor_total=data.valor_total,
        status=status_movimento,
        data_movimento=data.data_movimento or datetime.now(timezone.utc)
    )
    db.add(movimento)
    await db.flush()

    for item_data in data.itens:
        item = EstoqueMovimentoItem(
            tenant_id=tenant_id,
            movimento_id=movimento.id,
            produto_id=item_data.produto_id,
            quantidade=item_data.quantidade,
            lote=item_data.lote or "UNICO",
            validade=item_data.validade,
            valor_unitario=item_data.valor_unitario,
            valor_total=item_data.valor_total,
            localidade_origem_id=item_data.localidade_origem_id,
            localidade_destino_id=item_data.localidade_destino_id
        )
        db.add(item)

        # Atualiza Saldo
        if data.tipo == "ENTRADA":
            if not data.estoque_destino_id:
                raise HTTPException(status_code=400, detail="Estoque de destino obrigatório para entrada")
            saldo = await get_or_create_saldo(db, tenant_id, item.produto_id, data.estoque_destino_id, item.lote, item.validade, item.localidade_destino_id)
            saldo.quantidade_atual += item.quantidade
            saldo.atualizado_em = datetime.now(timezone.utc)

        elif data.tipo == "SAIDA":
            if not data.estoque_origem_id:
                raise HTTPException(status_code=400, detail="Estoque de origem obrigatório para saída")
            saldo = await get_or_create_saldo(db, tenant_id, item.produto_id, data.estoque_origem_id, item.lote, item.validade, item.localidade_origem_id)
            if saldo.quantidade_atual < item.quantidade:
                raise HTTPException(status_code=400, detail=f"Saldo insuficiente para lote {item.lote}")
            saldo.quantidade_atual -= item.quantidade
            saldo.atualizado_em = datetime.now(timezone.utc)

        elif data.tipo == "TRANSFERENCIA":
            if not data.estoque_origem_id or not data.estoque_destino_id:
                raise HTTPException(status_code=400, detail="Estoque de origem e destino obrigatórios para transferência")
            # Tira da origem, mas só entra no destino quando a transferência for aceita
            saldo_origem = await get_or_create_saldo(db, tenant_id, item.produto_id, data.estoque_origem_id, item.lote, item.validade, item.localidade_origem_id)
            if saldo_origem.quantidade_atual < item.quantidade:
                raise HTTPException(status_code=400, detail=f"Saldo insuficiente na origem para lote {item.lote}")
            saldo_origem.quantidade_atual -= item.quantidade
            saldo_origem.atualizado_em = datetime.now(timezone.utc)

        elif data.tipo == "DEVOLUCAO":
            if not data.estoque_destino_id:
                raise HTTPException(status_code=400, detail="Estoque de destino obrigatório para devolução")
            saldo = await get_or_create_saldo(db, tenant_id, item.produto_id, data.estoque_destino_id, item.lote, item.validade, item.localidade_destino_id)
            saldo.quantidade_atual += item.quantidade
            saldo.atualizado_em = datetime.now(timezone.utc)

        elif data.tipo == "AJUSTE":
            # Para ajuste, usamos o estoque_origem_id como o 'estoque afetado'.
            # A quantidade pode ser positiva ou negativa.
            estoque_afetado = data.estoque_origem_id or data.estoque_destino_id
            if not estoque_afetado:
                 raise HTTPException(status_code=400, detail="Estoque não informado para o ajuste")
            saldo = await get_or_create_saldo(db, tenant_id, item.produto_id, estoque_afetado, item.lote, item.validade, item.localidade_origem_id)
            saldo.quantidade_atual += item.quantidade
            saldo.atualizado_em = datetime.now(timezone.utc)

    # Recarregar o movimento com os relacionamentos (itens) para retornar corretamente
    result = await db.execute(
        select(EstoqueMovimento)
        .options(selectinload(EstoqueMovimento.itens))
        .where(EstoqueMovimento.id == movimento.id)
    )
    return result.scalar_one()


async def aceitar_transferencia(
    db: AsyncSession, tenant_id: UUID, user_id: UUID, movimento_id: UUID
) -> EstoqueMovimento:
    """
    Recebe a transferência pendente e adiciona os itens ao saldo do destino.
    """
    result = await db.execute(
        select(EstoqueMovimento)
        .options(selectinload(EstoqueMovimento.itens))
        .where(
            EstoqueMovimento.id == movimento_id, 
            EstoqueMovimento.tenant_id == tenant_id
        )
    )
    mov = result.scalar_one_or_none()
    
    if not mov or mov.tipo != "TRANSFERENCIA" or mov.status != "PENDENTE":
        raise HTTPException(status_code=400, detail="Transferência inválida ou já processada")
        
    mov.status = "CONCLUIDO"
    mov.atualizado_em = datetime.now(timezone.utc)
    
    for item in mov.itens:
        saldo_destino = await get_or_create_saldo(
            db, tenant_id, item.produto_id, mov.estoque_destino_id, item.lote, item.validade, item.localidade_destino_id
        )
        saldo_destino.quantidade_atual += item.quantidade
        saldo_destino.atualizado_em = datetime.now(timezone.utc)
        
    return mov
