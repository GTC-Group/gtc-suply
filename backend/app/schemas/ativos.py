"""
GTC Software — Ativos Schemas
Pydantic schemas for the Ativos module.
"""

from typing import Optional, List
from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime, date
import uuid


class AtivoCategoriaBase(BaseModel):
    nome: str


class AtivoCategoriaCreate(AtivoCategoriaBase):
    pass


class AtivoCategoriaUpdate(BaseModel):
    nome: Optional[str] = None
    ativo: Optional[bool] = None


class AtivoCategoriaResponse(AtivoCategoriaBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    ativo: bool
    criado_em: datetime

    model_config = ConfigDict(from_attributes=True)


class AtivoTipoAquisicaoBase(BaseModel):
    nome: str


class AtivoTipoAquisicaoCreate(AtivoTipoAquisicaoBase):
    pass


class AtivoTipoAquisicaoUpdate(BaseModel):
    nome: Optional[str] = None
    ativo: Optional[bool] = None


class AtivoTipoAquisicaoResponse(AtivoTipoAquisicaoBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    ativo: bool
    criado_em: datetime

    model_config = ConfigDict(from_attributes=True)


class AtivoBase(BaseModel):
    numero_patrimonio: str
    nome: str
    tipo_aquisicao_id: Optional[uuid.UUID] = None
    categoria_id: Optional[uuid.UUID] = None
    marca: Optional[str] = None
    modelo: Optional[str] = None
    numero_serie: Optional[str] = None
    descricao: Optional[str] = None
    data_aquisicao: Optional[date] = None
    acessorios: Optional[str] = None
    status: str = "Disponível"
    localizacao: Optional[str] = None
    colaborador_id: Optional[uuid.UUID] = None
    dias_fiscalizacao: int = 0
    data_ultima_preventiva: Optional[date] = None
    # data_proxima_preventiva and nota_fiscal_url will be handled internally or separately


class AtivoCreate(AtivoBase):
    pass


class AtivoUpdate(BaseModel):
    numero_patrimonio: Optional[str] = None
    nome: Optional[str] = None
    tipo_aquisicao_id: Optional[uuid.UUID] = None
    categoria_id: Optional[uuid.UUID] = None
    marca: Optional[str] = None
    modelo: Optional[str] = None
    numero_serie: Optional[str] = None
    descricao: Optional[str] = None
    data_aquisicao: Optional[date] = None
    acessorios: Optional[str] = None
    status: Optional[str] = None
    localizacao: Optional[str] = None
    colaborador_id: Optional[uuid.UUID] = None
    dias_fiscalizacao: Optional[int] = None
    data_ultima_preventiva: Optional[date] = None
    data_proxima_preventiva: Optional[date] = None
    ativo: Optional[bool] = None


class AtivoResponse(AtivoBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    nota_fiscal_url: Optional[str] = None
    data_proxima_preventiva: Optional[date] = None
    ativo: bool
    criado_em: datetime
    atualizado_em: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class AtivoManutencaoBase(BaseModel):
    ativo_id: uuid.UUID
    status: str
    tipo: str
    data_ocorrencia: Optional[date] = None
    data_acionamento: Optional[date] = None
    colaborador_reportou_id: Optional[uuid.UUID] = None
    colaborador_reportou_nome: Optional[str] = None
    descricao_problema: Optional[str] = None
    houve_substituicao: bool = False
    patrimonio_antigo: Optional[str] = None
    patrimonio_novo: Optional[str] = None
    assistencia_tecnica: Optional[str] = None
    tipo_reparo: Optional[str] = None
    data_envio: Optional[date] = None
    data_retorno_prevista_real: Optional[date] = None
    garantia: Optional[str] = None
    valor_orcamento: Optional[float] = None
    tipo_pagamento: Optional[str] = None
    status_pagamento: Optional[str] = None
    data_vencimento_pagamento: Optional[date] = None


class AtivoManutencaoCreate(AtivoManutencaoBase):
    pass


class AtivoManutencaoUpdate(BaseModel):
    status: Optional[str] = None
    tipo: Optional[str] = None
    data_ocorrencia: Optional[date] = None
    data_acionamento: Optional[date] = None
    colaborador_reportou_id: Optional[uuid.UUID] = None
    colaborador_reportou_nome: Optional[str] = None
    descricao_problema: Optional[str] = None
    houve_substituicao: Optional[bool] = None
    patrimonio_antigo: Optional[str] = None
    patrimonio_novo: Optional[str] = None
    assistencia_tecnica: Optional[str] = None
    tipo_reparo: Optional[str] = None
    data_envio: Optional[date] = None
    data_retorno_prevista_real: Optional[date] = None
    garantia: Optional[str] = None
    valor_orcamento: Optional[float] = None
    tipo_pagamento: Optional[str] = None
    status_pagamento: Optional[str] = None
    data_vencimento_pagamento: Optional[date] = None


class AtivoManutencaoResponse(AtivoManutencaoBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    foto_problema_url: Optional[str] = None
    orcamento_url: Optional[str] = None
    nota_fiscal_servico_url: Optional[str] = None
    criado_em: datetime

    model_config = ConfigDict(from_attributes=True)


class ConcluirPreventivaRequest(BaseModel):
    nova_data_proxima: Optional[date] = None
