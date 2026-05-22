"""
GTC Software — Ativos Models
All asset management related database models.
"""

import uuid
from datetime import datetime, timezone, date

from sqlalchemy import (
    String, Boolean, DateTime, Date, ForeignKey, Text, Numeric,
    Integer, Float
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class AtivoCategoria(Base):
    """Categorias para os ativos (ex: Máquinas, Telefonia)."""
    __tablename__ = "ativo_categorias"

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
        return f"<AtivoCategoria {self.nome}>"


class AtivoTipoAquisicao(Base):
    """Tipos de Aquisição para os ativos (ex: Comodato, Compra)."""
    __tablename__ = "ativo_tipos_aquisicao"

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
        return f"<AtivoTipoAquisicao {self.nome}>"


class Ativo(Base):
    """Cadastro principal de Ativos."""
    __tablename__ = "ativos"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    numero_patrimonio: Mapped[str] = mapped_column(String(100), nullable=False)
    
    tipo_aquisicao_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("ativo_tipos_aquisicao.id"), nullable=True
    )
    categoria_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("ativo_categorias.id"), nullable=True
    )
    
    nome: Mapped[str] = mapped_column(String(255), nullable=False)
    marca: Mapped[str | None] = mapped_column(String(255), nullable=True)
    modelo: Mapped[str | None] = mapped_column(String(255), nullable=True)
    numero_serie: Mapped[str | None] = mapped_column(String(255), nullable=True)
    descricao: Mapped[str | None] = mapped_column(Text, nullable=True)
    nota_fiscal_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    data_aquisicao: Mapped[date | None] = mapped_column(Date, nullable=True)
    acessorios: Mapped[str | None] = mapped_column(Text, nullable=True)
    
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="Disponível")
    
    localizacao: Mapped[str | None] = mapped_column(String(255), nullable=True)
    colaborador_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )
    
    dias_fiscalizacao: Mapped[int] = mapped_column(Integer, default=0)
    data_ultima_preventiva: Mapped[date | None] = mapped_column(Date, nullable=True)
    data_proxima_preventiva: Mapped[date | None] = mapped_column(Date, nullable=True)
    
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    atualizado_em: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), onupdate=lambda: datetime.now(timezone.utc), nullable=True
    )

    # Relationships
    categoria = relationship("AtivoCategoria", lazy="selectin")
    tipo_aquisicao = relationship("AtivoTipoAquisicao", lazy="selectin")
    colaborador = relationship("User", lazy="selectin")

    def __repr__(self):
        return f"<Ativo {self.numero_patrimonio} - {self.nome}>"


class AtivoManutencao(Base):
    """Histórico de manutenções e visitas dos ativos."""
    __tablename__ = "ativo_manutencoes"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    ativo_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("ativos.id"), nullable=False, index=True
    )
    
    status: Mapped[str] = mapped_column(String(50), nullable=False) # Concluído, Em execução, Em manutenção externa, Cancelado
    tipo: Mapped[str] = mapped_column(String(50), nullable=False) # Corretiva, Preventiva
    
    data_ocorrencia: Mapped[date | None] = mapped_column(Date, nullable=True)
    data_acionamento: Mapped[date | None] = mapped_column(Date, nullable=True)
    
    colaborador_reportou_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )
    colaborador_reportou_nome: Mapped[str | None] = mapped_column(String(255), nullable=True)
    
    descricao_problema: Mapped[str | None] = mapped_column(Text, nullable=True)
    foto_problema_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    
    houve_substituicao: Mapped[bool] = mapped_column(Boolean, default=False)
    patrimonio_antigo: Mapped[str | None] = mapped_column(String(100), nullable=True)
    patrimonio_novo: Mapped[str | None] = mapped_column(String(100), nullable=True)
    
    assistencia_tecnica: Mapped[str | None] = mapped_column(String(255), nullable=True)
    tipo_reparo: Mapped[str | None] = mapped_column(String(50), nullable=True) # Externa, Presencial, Online
    
    data_envio: Mapped[date | None] = mapped_column(Date, nullable=True)
    data_retorno_prevista_real: Mapped[date | None] = mapped_column(Date, nullable=True)
    
    garantia: Mapped[str | None] = mapped_column(String(100), nullable=True)
    
    orcamento_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    valor_orcamento: Mapped[float | None] = mapped_column(Numeric(12, 2), nullable=True)
    
    nota_fiscal_servico_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    
    tipo_pagamento: Mapped[str | None] = mapped_column(String(50), nullable=True)
    status_pagamento: Mapped[str | None] = mapped_column(String(50), nullable=True)
    data_vencimento_pagamento: Mapped[date | None] = mapped_column(Date, nullable=True)
    
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    # Relationships
    ativo = relationship("Ativo", lazy="selectin")
    colaborador_reportou = relationship("User", lazy="selectin")

    def __repr__(self):
        return f"<AtivoManutencao {self.id} - {self.tipo}>"
