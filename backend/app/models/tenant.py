"""
GTC Software — Tenant Model
Central table for multitenant management.
"""

import uuid
from datetime import datetime, timezone, date

from sqlalchemy import String, Boolean, DateTime, Date, Text
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Tenant(Base):
    __tablename__ = "tenants"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    nome: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    plano: Mapped[str] = mapped_column(String(50), default="free")  # free | basic | pro
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    validade_acesso: Mapped[date | None] = mapped_column(Date, nullable=True)
    configuracoes: Mapped[dict | None] = mapped_column(JSONB, default=dict)

    def __repr__(self):
        return f"<Tenant {self.nome} ({self.slug})>"
