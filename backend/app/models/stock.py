"""
GTC Software — Stock Models
All inventory/stock related database models.
"""

import uuid
from datetime import datetime, timezone, date
from decimal import Decimal

from sqlalchemy import (
    String, Boolean, DateTime, Date, ForeignKey, Text, Numeric,
    UniqueConstraint, Table, Column
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

# Tabela associativa para Estoque <-> Responsaveis
estoque_responsaveis = Table(
    "estoque_responsaveis",
    Base.metadata,
    Column("estoque_id", UUID(as_uuid=True), ForeignKey("estoques.id"), primary_key=True),
    Column("user_id", UUID(as_uuid=True), ForeignKey("users.id"), primary_key=True),
)


class Estoque(Base):
    """Physical stock locations (e.g., Estoque SP, Estoque Central)."""
    __tablename__ = "estoques"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    nome: Mapped[str] = mapped_column(String(255), nullable=False)
    descricao: Mapped[str | None] = mapped_column(Text, nullable=True)
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    # Relationships
    responsaveis = relationship("User", secondary=estoque_responsaveis, lazy="selectin")
    localidades = relationship("EstoqueLocalidade", back_populates="estoque", cascade="all, delete-orphan", lazy="selectin")

    def __repr__(self):
        return f"<Estoque {self.nome}>"


class EstoqueLocalidade(Base):
    """Specific locations within a physical stock (e.g., Prateleira 1, Armário B)."""
    __tablename__ = "estoque_localidades"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    estoque_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("estoques.id"), nullable=False, index=True
    )
    nome: Mapped[str] = mapped_column(String(255), nullable=False)
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    # Relationships
    estoque = relationship("Estoque", back_populates="localidades")

    def __repr__(self):
        return f"<EstoqueLocalidade {self.nome} ({self.estoque_id})>"


class FamiliasProdutos(Base):
    """Product families (e.g., Injetáveis, Comprimidos)."""
    __tablename__ = "familias_produtos"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    nome: Mapped[str] = mapped_column(String(255), nullable=False)
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    def __repr__(self):
        return f"<FamiliasProdutos {self.nome}>"


class TiposDescarte(Base):
    """Discard reasons (e.g., Vencimento, Quebra)."""
    __tablename__ = "tipos_descarte"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    nome: Mapped[str] = mapped_column(String(255), nullable=False)
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    def __repr__(self):
        return f"<TiposDescarte {self.nome}>"


class Fornecedor(Base):
    """Suppliers linked to a tenant."""
    __tablename__ = "fornecedores"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    razao_social: Mapped[str] = mapped_column(String(255), nullable=False)
    nome_fantasia: Mapped[str | None] = mapped_column(String(255), nullable=True)
    cnpj: Mapped[str | None] = mapped_column(String(20), nullable=True)
    contato: Mapped[str | None] = mapped_column(String(255), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    def __repr__(self):
        return f"<Fornecedor {self.razao_social}>"


class UnidadeMedida(Base):
    """Units of measurement (e.g., Unidade, Litro, Grama, Caixa)."""
    __tablename__ = "unidades_medida"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    nome: Mapped[str] = mapped_column(String(100), nullable=False)
    sigla: Mapped[str] = mapped_column(String(10), nullable=False)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    def __repr__(self):
        return f"<UnidadeMedida {self.nome} ({self.sigla})>"


class EstoqueProduto(Base):
    """Product catalog for the tenant."""
    __tablename__ = "estoque_produtos"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    nome: Mapped[str] = mapped_column(String(255), nullable=False)
    descricao: Mapped[str | None] = mapped_column(Text, nullable=True)
    codigo_interno: Mapped[str | None] = mapped_column(String(100), nullable=True)
    codigo_barras: Mapped[str | None] = mapped_column(String(100), nullable=True)
    fornecedor_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fornecedores.id"), nullable=True
    )
    unidade_medida_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("unidades_medida.id"), nullable=True
    )
    familia_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("familias_produtos.id"), nullable=True
    )
    principio_ativo: Mapped[str | None] = mapped_column(String(255), nullable=True)
    estoque_minimo: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    estoque_maximo: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    ponto_pedido: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    ponto_pedido_recomendado: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    demanda: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    controla_lote: Mapped[bool] = mapped_column(Boolean, default=False)
    controla_validade: Mapped[bool] = mapped_column(Boolean, default=False)
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    importacao_pendente: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    importacao_dados: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    # Relationships
    fornecedor = relationship("Fornecedor", lazy="selectin")
    unidade_medida = relationship("UnidadeMedida", lazy="selectin")
    familia = relationship("FamiliasProdutos", lazy="selectin")

    def __repr__(self):
        return f"<EstoqueProduto {self.nome}>"


class EstoqueSaldo(Base):
    """Current balance per product per physical stock location."""
    __tablename__ = "estoque_saldos"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    produto_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("estoque_produtos.id"), nullable=False
    )
    estoque_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("estoques.id"), nullable=False
    )
    localidade_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("estoque_localidades.id"), nullable=True
    )
    lote: Mapped[str] = mapped_column(String(100), nullable=False, default="UNICO")
    validade: Mapped[date | None] = mapped_column(Date, nullable=True)
    quantidade_atual: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, default=0
    )
    atualizado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    __table_args__ = (
        UniqueConstraint("produto_id", "estoque_id", "localidade_id", "lote", name="uq_saldo_prod_est_loc_lote"),
    )

    # Relationships
    produto = relationship("EstoqueProduto", lazy="selectin")
    estoque = relationship("Estoque", lazy="selectin")
    localidade = relationship("EstoqueLocalidade", lazy="selectin")

    def __repr__(self):
        return f"<EstoqueSaldo produto={self.produto_id} estoque={self.estoque_id} qty={self.quantidade_atual}>"


class EstoqueMovimento(Base):
    """Immutable record of all stock movements (Header)."""
    __tablename__ = "estoque_movimentos"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    tipo: Mapped[str] = mapped_column(
        String(50), nullable=False
    )  # ENTRADA | SAIDA | TRANSFERENCIA | DEVOLUCAO | AJUSTE
    tipo_compra_descarte: Mapped[str | None] = mapped_column(
        String(50), nullable=True
    )  # COMPRA | BONIFICACAO | UTILIZACAO_INTERNA | DESCARTE
    estoque_origem_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("estoques.id"), nullable=True
    )
    estoque_destino_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("estoques.id"), nullable=True
    )
    numero_nota_fiscal: Mapped[str | None] = mapped_column(String(100), nullable=True)
    fornecedor_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fornecedores.id"), nullable=True
    )
    usuario_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    responsavel_retirada: Mapped[str | None] = mapped_column(String(255), nullable=True)
    motivo: Mapped[str | None] = mapped_column(Text, nullable=True)
    justificativa: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(
        String(50), default="CONCLUIDO"
    )  # CONCLUIDO | PENDENTE (for transfers)
    valor_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    data_movimento: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    # Relationships
    estoque_origem = relationship("Estoque", foreign_keys=[estoque_origem_id], lazy="selectin")
    estoque_destino = relationship("Estoque", foreign_keys=[estoque_destino_id], lazy="selectin")
    fornecedor = relationship("Fornecedor", lazy="selectin")
    usuario = relationship("User", lazy="selectin")
    itens = relationship("EstoqueMovimentoItem", back_populates="movimento", cascade="all, delete-orphan", lazy="selectin")

    def __repr__(self):
        return f"<EstoqueMovimento {self.tipo} {self.id}>"


class EstoqueMovimentoItem(Base):
    """Details of items inside a movement (Cart)."""
    __tablename__ = "estoque_movimento_itens"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    movimento_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("estoque_movimentos.id"), nullable=False
    )
    produto_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("estoque_produtos.id"), nullable=False
    )
    quantidade: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    lote: Mapped[str | None] = mapped_column(String(100), nullable=True)
    validade: Mapped[date | None] = mapped_column(Date, nullable=True)
    valor_unitario: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    valor_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    localidade_origem_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("estoque_localidades.id"), nullable=True
    )
    localidade_destino_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("estoque_localidades.id"), nullable=True
    )

    # Relationships
    movimento = relationship("EstoqueMovimento", back_populates="itens")
    produto = relationship("EstoqueProduto", lazy="selectin")
    localidade_origem = relationship("EstoqueLocalidade", foreign_keys=[localidade_origem_id], lazy="selectin")
    localidade_destino = relationship("EstoqueLocalidade", foreign_keys=[localidade_destino_id], lazy="selectin")

    def __repr__(self):
        return f"<EstoqueMovimentoItem {self.produto_id} qty={self.quantidade}>"
