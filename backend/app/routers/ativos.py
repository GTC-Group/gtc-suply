"""
GTC Software — Ativos Router
API endpoints for the Ativos module (Categories, Acquisition Types, Assets, and Maintenance).
"""

import os
import uuid
from datetime import datetime, date, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.config import settings
from app.core.security import get_current_user
from app.models.user import User
from app.models.ativos import AtivoCategoria, AtivoTipoAquisicao, Ativo, AtivoManutencao
from app.schemas.ativos import (
    AtivoCategoriaCreate, AtivoCategoriaUpdate, AtivoCategoriaResponse,
    AtivoTipoAquisicaoCreate, AtivoTipoAquisicaoUpdate, AtivoTipoAquisicaoResponse,
    AtivoCreate, AtivoUpdate, AtivoResponse,
    AtivoManutencaoCreate, AtivoManutencaoUpdate, AtivoManutencaoResponse,
    ConcluirPreventivaRequest
)

router = APIRouter()

# -----------------------------------------------------------------------------
# CATEGORIAS
# -----------------------------------------------------------------------------

@router.get("/categorias", response_model=List[AtivoCategoriaResponse])
async def list_categorias(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(AtivoCategoria).where(AtivoCategoria.tenant_id == current_user.tenant_id)
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/categorias", response_model=AtivoCategoriaResponse, status_code=status.HTTP_201_CREATED)
async def create_categoria(
    data: AtivoCategoriaCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    nova_categoria = AtivoCategoria(
        tenant_id=current_user.tenant_id,
        nome=data.nome
    )
    db.add(nova_categoria)
    await db.commit()
    await db.refresh(nova_categoria)
    return nova_categoria


@router.put("/categorias/{categoria_id}", response_model=AtivoCategoriaResponse)
async def update_categoria(
    categoria_id: uuid.UUID,
    data: AtivoCategoriaUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(AtivoCategoria).where(
        AtivoCategoria.id == categoria_id,
        AtivoCategoria.tenant_id == current_user.tenant_id
    )
    result = await db.execute(query)
    categoria = result.scalar_one_or_none()
    
    if not categoria:
        raise HTTPException(status_code=404, detail="Categoria não encontrada")
        
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(categoria, key, value)
        
    await db.commit()
    await db.refresh(categoria)
    return categoria


@router.delete("/categorias/{categoria_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_categoria(
    categoria_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(AtivoCategoria).where(
        AtivoCategoria.id == categoria_id,
        AtivoCategoria.tenant_id == current_user.tenant_id
    )
    result = await db.execute(query)
    categoria = result.scalar_one_or_none()
    
    if not categoria:
        raise HTTPException(status_code=404, detail="Categoria não encontrada")
        
    await db.delete(categoria)
    await db.commit()


# -----------------------------------------------------------------------------
# TIPOS DE AQUISIÇÃO
# -----------------------------------------------------------------------------

@router.get("/tipos-aquisicao", response_model=List[AtivoTipoAquisicaoResponse])
async def list_tipos_aquisicao(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(AtivoTipoAquisicao).where(AtivoTipoAquisicao.tenant_id == current_user.tenant_id)
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/tipos-aquisicao", response_model=AtivoTipoAquisicaoResponse, status_code=status.HTTP_201_CREATED)
async def create_tipo_aquisicao(
    data: AtivoTipoAquisicaoCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    novo_tipo = AtivoTipoAquisicao(
        tenant_id=current_user.tenant_id,
        nome=data.nome
    )
    db.add(novo_tipo)
    await db.commit()
    await db.refresh(novo_tipo)
    return novo_tipo


@router.put("/tipos-aquisicao/{tipo_id}", response_model=AtivoTipoAquisicaoResponse)
async def update_tipo_aquisicao(
    tipo_id: uuid.UUID,
    data: AtivoTipoAquisicaoUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(AtivoTipoAquisicao).where(
        AtivoTipoAquisicao.id == tipo_id,
        AtivoTipoAquisicao.tenant_id == current_user.tenant_id
    )
    result = await db.execute(query)
    tipo = result.scalar_one_or_none()
    
    if not tipo:
        raise HTTPException(status_code=404, detail="Tipo de aquisição não encontrado")
        
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(tipo, key, value)
        
    await db.commit()
    await db.refresh(tipo)
    return tipo


@router.delete("/tipos-aquisicao/{tipo_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_tipo_aquisicao(
    tipo_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(AtivoTipoAquisicao).where(
        AtivoTipoAquisicao.id == tipo_id,
        AtivoTipoAquisicao.tenant_id == current_user.tenant_id
    )
    result = await db.execute(query)
    tipo = result.scalar_one_or_none()
    
    if not tipo:
        raise HTTPException(status_code=404, detail="Tipo de aquisição não encontrado")
        
    await db.delete(tipo)
    await db.commit()


# -----------------------------------------------------------------------------
# ATIVOS
# -----------------------------------------------------------------------------

def handle_upload(file: UploadFile, folder: str) -> str:
    ext = file.filename.split(".")[-1] if file.filename else "file"
    filename = f"{uuid.uuid4()}.{ext}"
    target_dir = os.path.join(settings.UPLOAD_DIR, folder)
    os.makedirs(target_dir, exist_ok=True)
    filepath = os.path.join(target_dir, filename)
    
    with open(filepath, "wb") as f:
        f.write(file.file.read())
        
    return f"/uploads/{folder}/{filename}"

@router.get("/ativos", response_model=List[AtivoResponse])
async def list_ativos(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(Ativo).where(Ativo.tenant_id == current_user.tenant_id)
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/ativos", response_model=AtivoResponse, status_code=status.HTTP_201_CREATED)
async def create_ativo(
    data: AtivoCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify uniqueness of numero_patrimonio
    query = select(Ativo).where(
        Ativo.numero_patrimonio == data.numero_patrimonio,
        Ativo.tenant_id == current_user.tenant_id
    )
    result = await db.execute(query)
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Número de patrimônio já existe")

    # Calcula a próxima preventiva se tiver data da ultima
    proxima = None
    if data.data_ultima_preventiva and data.dias_fiscalizacao > 0:
        proxima = data.data_ultima_preventiva + timedelta(days=data.dias_fiscalizacao)

    novo_ativo = Ativo(
        tenant_id=current_user.tenant_id,
        **data.model_dump(),
        data_proxima_preventiva=proxima
    )
    db.add(novo_ativo)
    await db.commit()
    await db.refresh(novo_ativo)
    return novo_ativo


@router.put("/ativos/{ativo_id}", response_model=AtivoResponse)
async def update_ativo(
    ativo_id: uuid.UUID,
    data: AtivoUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(Ativo).where(
        Ativo.id == ativo_id,
        Ativo.tenant_id == current_user.tenant_id
    )
    result = await db.execute(query)
    ativo = result.scalar_one_or_none()
    
    if not ativo:
        raise HTTPException(status_code=404, detail="Ativo não encontrado")
        
    # Prevent duplicate patrimonio
    if data.numero_patrimonio and data.numero_patrimonio != ativo.numero_patrimonio:
        check_q = select(Ativo).where(
            Ativo.numero_patrimonio == data.numero_patrimonio,
            Ativo.tenant_id == current_user.tenant_id
        )
        if (await db.execute(check_q)).scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Número de patrimônio já existe")

    update_data = data.model_dump(exclude_unset=True)
    
    # Recalcula a proxima preventiva se necessario
    if "dias_fiscalizacao" in update_data or "data_ultima_preventiva" in update_data:
        dias = update_data.get("dias_fiscalizacao", ativo.dias_fiscalizacao)
        ultima = update_data.get("data_ultima_preventiva", ativo.data_ultima_preventiva)
        
        if ultima and dias > 0:
            update_data["data_proxima_preventiva"] = ultima + timedelta(days=dias)

    for key, value in update_data.items():
        setattr(ativo, key, value)
        
    await db.commit()
    await db.refresh(ativo)
    return ativo


@router.post("/ativos/{ativo_id}/upload-nota")
async def upload_ativo_nota_fiscal(
    ativo_id: uuid.UUID,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(Ativo).where(Ativo.id == ativo_id, Ativo.tenant_id == current_user.tenant_id)
    ativo = (await db.execute(query)).scalar_one_or_none()
    if not ativo:
        raise HTTPException(status_code=404, detail="Ativo não encontrado")
        
    url = handle_upload(file, "ativos")
    ativo.nota_fiscal_url = url
    await db.commit()
    return {"url": url}


# -----------------------------------------------------------------------------
# MANUTENÇÕES E VISITAS
# -----------------------------------------------------------------------------

@router.get("/manutencoes", response_model=List[AtivoManutencaoResponse])
async def list_manutencoes(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(AtivoManutencao).where(
        AtivoManutencao.tenant_id == current_user.tenant_id
    ).order_by(AtivoManutencao.criado_em.desc())
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/manutencoes", response_model=AtivoManutencaoResponse, status_code=status.HTTP_201_CREATED)
async def create_manutencao(
    data: AtivoManutencaoCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify Ativo exists
    q_ativo = select(Ativo).where(Ativo.id == data.ativo_id, Ativo.tenant_id == current_user.tenant_id)
    if not (await db.execute(q_ativo)).scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Ativo não encontrado")

    nova_manutencao = AtivoManutencao(
        tenant_id=current_user.tenant_id,
        **data.model_dump()
    )
    db.add(nova_manutencao)
    await db.commit()
    await db.refresh(nova_manutencao)
    return nova_manutencao


@router.put("/manutencoes/{manutencao_id}", response_model=AtivoManutencaoResponse)
async def update_manutencao(
    manutencao_id: uuid.UUID,
    data: AtivoManutencaoUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(AtivoManutencao).where(
        AtivoManutencao.id == manutencao_id,
        AtivoManutencao.tenant_id == current_user.tenant_id
    )
    result = await db.execute(query)
    manutencao = result.scalar_one_or_none()
    
    if not manutencao:
        raise HTTPException(status_code=404, detail="Manutenção não encontrada")
        
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(manutencao, key, value)
        
    await db.commit()
    await db.refresh(manutencao)
    return manutencao


@router.post("/manutencoes/{manutencao_id}/upload")
async def upload_manutencao_files(
    manutencao_id: uuid.UUID,
    tipo: str = Form(...), # 'foto_problema', 'orcamento', 'nota_fiscal_servico'
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(AtivoManutencao).where(
        AtivoManutencao.id == manutencao_id, 
        AtivoManutencao.tenant_id == current_user.tenant_id
    )
    manutencao = (await db.execute(query)).scalar_one_or_none()
    if not manutencao:
        raise HTTPException(status_code=404, detail="Manutenção não encontrada")
        
    url = handle_upload(file, "manutencoes")
    
    if tipo == 'foto_problema':
        manutencao.foto_problema_url = url
    elif tipo == 'orcamento':
        manutencao.orcamento_url = url
    elif tipo == 'nota_fiscal_servico':
        manutencao.nota_fiscal_servico_url = url
    else:
        raise HTTPException(status_code=400, detail="Tipo de arquivo inválido")
        
    await db.commit()
    return {"url": url, "tipo": tipo}


# -----------------------------------------------------------------------------
# CONTROLE PREVENTIVO
# -----------------------------------------------------------------------------

@router.post("/ativos/{ativo_id}/concluir-preventiva", status_code=status.HTTP_200_OK)
async def concluir_preventiva(
    ativo_id: uuid.UUID,
    data: ConcluirPreventivaRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    1) Atualizar a 'Data da Última Preventiva' para hoje. 
    2) Recalcular a 'Próxima Data'. 
    3) Gerar automaticamente um registro silencioso no 'Histórico de Manutenções'
    """
    query = select(Ativo).where(Ativo.id == ativo_id, Ativo.tenant_id == current_user.tenant_id)
    ativo = (await db.execute(query)).scalar_one_or_none()
    
    if not ativo:
        raise HTTPException(status_code=404, detail="Ativo não encontrado")

    hoje = date.today()
    
    # 1) Atualizar data da ultima preventiva
    ativo.data_ultima_preventiva = hoje
    
    # 2) Recalcular a próxima data
    if data.nova_data_proxima:
        ativo.data_proxima_preventiva = data.nova_data_proxima
    elif ativo.dias_fiscalizacao and ativo.dias_fiscalizacao > 0:
        ativo.data_proxima_preventiva = hoje + timedelta(days=ativo.dias_fiscalizacao)
    
    # 3) Gerar registro em Manutencoes
    nova_manutencao = AtivoManutencao(
        tenant_id=current_user.tenant_id,
        ativo_id=ativo.id,
        tipo="Preventiva",
        status="Concluído",
        data_ocorrencia=hoje,
        descricao_problema="Preventiva de rotina concluída e registrada automaticamente.",
        colaborador_reportou_id=current_user.id,
        colaborador_reportou_nome=current_user.nome
    )
    db.add(nova_manutencao)
    
    await db.commit()
    await db.refresh(ativo)
    
    return {"message": "Preventiva concluída com sucesso.", "ativo_id": ativo.id}
