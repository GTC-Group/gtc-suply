"""
GTC Software — Stock Schemas
Pydantic models for all inventory/stock endpoints.
"""

from pydantic import BaseModel, field_validator
from typing import Optional, List
from uuid import UUID
from datetime import datetime, date
from decimal import Decimal


# ── Familias e Tipos de Descarte ─────────────────────────

class FamiliaProdutoCreate(BaseModel):
    nome: str

class FamiliaProdutoUpdate(BaseModel):
    nome: Optional[str] = None
    ativo: Optional[bool] = None

class FamiliaProdutoResponse(BaseModel):
    id: UUID
    nome: str
    ativo: bool
    criado_em: datetime

    class Config:
        from_attributes = True


class TipoDescarteCreate(BaseModel):
    nome: str

class TipoDescarteUpdate(BaseModel):
    nome: Optional[str] = None
    ativo: Optional[bool] = None

class TipoDescarteResponse(BaseModel):
    id: UUID
    nome: str
    ativo: bool
    criado_em: datetime

    class Config:
        from_attributes = True


# ── Estoque (Physical Location) ─────────────────────────

class EstoqueCreate(BaseModel):
    nome: str
    descricao: Optional[str] = None
    responsaveis_ids: Optional[List[UUID]] = []

class EstoqueUpdate(BaseModel):
    nome: Optional[str] = None
    descricao: Optional[str] = None
    ativo: Optional[bool] = None
    responsaveis_ids: Optional[List[UUID]] = None

class EstoqueResponse(BaseModel):
    id: UUID
    nome: str
    descricao: Optional[str] = None
    ativo: bool
    criado_em: datetime
    # We could include responsaveis details here if needed

    class Config:
        from_attributes = True


# ── Estoque Localidade ──────────────────────────────────

class EstoqueLocalidadeCreate(BaseModel):
    nome: str

class EstoqueLocalidadeUpdate(BaseModel):
    nome: Optional[str] = None
    ativo: Optional[bool] = None

class EstoqueLocalidadeResponse(BaseModel):
    id: UUID
    estoque_id: UUID
    nome: str
    ativo: bool
    criado_em: datetime

    class Config:
        from_attributes = True


# ── Fornecedor ──────────────────────────────────────────

class FornecedorCreate(BaseModel):
    razao_social: str
    nome_fantasia: Optional[str] = None
    cnpj: Optional[str] = None
    contato: Optional[str] = None
    email: Optional[str] = None

class FornecedorUpdate(BaseModel):
    razao_social: Optional[str] = None
    nome_fantasia: Optional[str] = None
    cnpj: Optional[str] = None
    contato: Optional[str] = None
    email: Optional[str] = None
    ativo: Optional[bool] = None

class FornecedorResponse(BaseModel):
    id: UUID
    razao_social: str
    nome_fantasia: Optional[str] = None
    cnpj: Optional[str] = None
    contato: Optional[str] = None
    email: Optional[str] = None
    ativo: bool
    criado_em: datetime

    class Config:
        from_attributes = True


# ── Unidade de Medida ────────────────────────────────────

class UnidadeMedidaCreate(BaseModel):
    nome: str
    sigla: str

class UnidadeMedidaUpdate(BaseModel):
    nome: Optional[str] = None
    sigla: Optional[str] = None

class UnidadeMedidaResponse(BaseModel):
    id: UUID
    nome: str
    sigla: str
    criado_em: datetime

    class Config:
        from_attributes = True


# ── Produto ──────────────────────────────────────────────

class ProdutoCreate(BaseModel):
    nome: str
    descricao: Optional[str] = None
    codigo_interno: Optional[str] = None
    codigo_barras: Optional[str] = None
    fornecedor_id: Optional[UUID] = None
    unidade_medida_id: Optional[UUID] = None
    familia_id: Optional[UUID] = None
    principio_ativo: Optional[str] = None
    estoque_minimo: Optional[Decimal] = None
    estoque_maximo: Optional[Decimal] = None
    ponto_pedido: Optional[Decimal] = None
    ponto_pedido_recomendado: Optional[Decimal] = None
    demanda: Optional[Decimal] = None
    controla_lote: bool = False
    controla_validade: bool = False

class ProdutoUpdate(BaseModel):
    nome: Optional[str] = None
    descricao: Optional[str] = None
    codigo_interno: Optional[str] = None
    codigo_barras: Optional[str] = None
    fornecedor_id: Optional[UUID] = None
    unidade_medida_id: Optional[UUID] = None
    familia_id: Optional[UUID] = None
    principio_ativo: Optional[str] = None
    estoque_minimo: Optional[Decimal] = None
    estoque_maximo: Optional[Decimal] = None
    ponto_pedido: Optional[Decimal] = None
    ponto_pedido_recomendado: Optional[Decimal] = None
    demanda: Optional[Decimal] = None
    controla_lote: Optional[bool] = None
    controla_validade: Optional[bool] = None
    ativo: Optional[bool] = None

class ProdutoResponse(BaseModel):
    id: UUID
    nome: str
    descricao: Optional[str] = None
    codigo_interno: Optional[str] = None
    codigo_barras: Optional[str] = None
    fornecedor_id: Optional[UUID] = None
    fornecedor_nome: Optional[str] = None
    unidade_medida_id: Optional[UUID] = None
    unidade_medida_sigla: Optional[str] = None
    familia_id: Optional[UUID] = None
    familia_nome: Optional[str] = None
    principio_ativo: Optional[str] = None
    estoque_minimo: Optional[Decimal] = None
    estoque_maximo: Optional[Decimal] = None
    ponto_pedido: Optional[Decimal] = None
    ponto_pedido_recomendado: Optional[Decimal] = None
    demanda: Optional[Decimal] = None
    controla_lote: bool = False
    controla_validade: bool = False
    ativo: bool
    importacao_pendente: bool = False
    importacao_dados: Optional[dict] = None
    criado_em: datetime
    saldo_total: Optional[Decimal] = None

    class Config:
        from_attributes = True

class ProdutoListResponse(BaseModel):
    items: list[ProdutoResponse]
    total: int
    page: int
    page_size: int


# ── Saldo ────────────────────────────────────────────────

class SaldoResponse(BaseModel):
    id: UUID
    produto_id: UUID
    produto_nome: Optional[str] = None
    estoque_id: UUID
    estoque_nome: Optional[str] = None
    localidade_id: Optional[UUID] = None
    localidade_nome: Optional[str] = None
    lote: str
    validade: Optional[date] = None
    quantidade_atual: Decimal
    atualizado_em: datetime

    class Config:
        from_attributes = True


# ── Movimentação (Header / Detail) ───────────────────────

class MovimentoItemCreate(BaseModel):
    produto_id: UUID
    quantidade: Decimal
    lote: Optional[str] = None
    validade: Optional[date] = None
    valor_unitario: Decimal = Decimal('0.00')
    valor_total: Decimal = Decimal('0.00')
    localidade_origem_id: Optional[UUID] = None
    localidade_destino_id: Optional[UUID] = None

    @field_validator("quantidade")
    @classmethod
    def quantidade_positiva(cls, v):
        if v <= 0:
            raise ValueError("Quantidade deve ser maior que zero")
        return v

class MovimentoItemResponse(BaseModel):
    id: UUID
    produto_id: UUID
    produto_nome: Optional[str] = None
    quantidade: Decimal
    lote: Optional[str] = None
    validade: Optional[date] = None
    valor_unitario: Decimal
    valor_total: Decimal
    localidade_origem_id: Optional[UUID] = None
    localidade_origem_nome: Optional[str] = None
    localidade_destino_id: Optional[UUID] = None
    localidade_destino_nome: Optional[str] = None

    class Config:
        from_attributes = True

# Generic create schema for the cart
class MovimentoCreate(BaseModel):
    tipo: str  # ENTRADA | SAIDA | TRANSFERENCIA | DEVOLUCAO | AJUSTE
    tipo_compra_descarte: Optional[str] = None  # COMPRA | BONIFICACAO | UTILIZACAO_INTERNA | UUID(descarte)
    estoque_origem_id: Optional[UUID] = None
    estoque_destino_id: Optional[UUID] = None
    numero_nota_fiscal: Optional[str] = None
    fornecedor_id: Optional[UUID] = None
    responsavel_retirada: Optional[str] = None
    motivo: Optional[str] = None
    justificativa: Optional[str] = None
    valor_total: Decimal = Decimal('0.00')
    data_movimento: Optional[datetime] = None # Allows user to select past dates if needed
    itens: list[MovimentoItemCreate]

class MovimentoResponse(BaseModel):
    id: UUID
    tipo: str
    tipo_compra_descarte: Optional[str] = None
    estoque_origem_id: Optional[UUID] = None
    estoque_origem_nome: Optional[str] = None
    estoque_destino_id: Optional[UUID] = None
    estoque_destino_nome: Optional[str] = None
    numero_nota_fiscal: Optional[str] = None
    fornecedor_id: Optional[UUID] = None
    fornecedor_nome: Optional[str] = None
    usuario_id: UUID
    usuario_nome: Optional[str] = None
    responsavel_retirada: Optional[str] = None
    motivo: Optional[str] = None
    justificativa: Optional[str] = None
    status: str
    valor_total: Decimal
    data_movimento: datetime
    criado_em: datetime
    itens: list[MovimentoItemResponse] = []

    class Config:
        from_attributes = True

class MovimentoListResponse(BaseModel):
    items: list[MovimentoResponse]
    total: int
    page: int
    page_size: int


# ── Dashboard ────────────────────────────────────────────

class DashboardStatsResponse(BaseModel):
    total_produtos: int
    itens_abaixo_ponto_pedido: int
    perdas_mes: int
    movimentacoes_hoje: int
    valor_estoque_atual: Decimal
    entradas_hoje_valor: Decimal
    saidas_hoje_valor: Decimal


class AlertaResponse(BaseModel):
    tipo: str  # "vencimento" | "saldo_critico" | "transferencia"
    produto_id: Optional[UUID] = None
    produto_nome: Optional[str] = None
    estoque_nome: Optional[str] = None
    valor: Optional[str] = None
    severidade: str  # "alta" | "media" | "baixa"
    # For transfers:
    movimento_id: Optional[UUID] = None
    data_transferencia: Optional[datetime] = None
    usuario_remetente: Optional[str] = None
