"""
GTC Software — Master Panel Router
Exclusive for MASTER role: manage tenants and global operations.
"""

from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.core.security import get_current_user, hash_password
from app.core.permissions import require_master
from app.models.tenant import Tenant
from app.models.user import User
from app.schemas.tenant import (
    TenantCreate, TenantUpdate, TenantResponse,
    TenantListResponse, TenantAdminCreate,
)
from app.schemas.auth import MessageResponse
from app.utils.audit import log_audit

import io
import pandas as pd
from fastapi import UploadFile, File
from app.models.stock import Fornecedor, UnidadeMedida, FamiliasProdutos, EstoqueProduto

router = APIRouter()


@router.get("/tenants", response_model=TenantListResponse)
async def list_tenants(
    current_user: User = Depends(require_master()),
    db: AsyncSession = Depends(get_db),
):
    """List all tenants (MASTER only)."""
    result = await db.execute(select(Tenant).order_by(Tenant.criado_em.desc()))
    tenants = result.scalars().all()
    total = (await db.execute(select(func.count(Tenant.id)))).scalar()
    return TenantListResponse(
        items=[TenantResponse.model_validate(t) for t in tenants],
        total=total,
    )


@router.post("/tenants", response_model=TenantResponse, status_code=201)
async def create_tenant(
    data: TenantCreate,
    current_user: User = Depends(require_master()),
    db: AsyncSession = Depends(get_db),
):
    """Create a new tenant (MASTER only)."""
    existing = await db.execute(select(Tenant).where(Tenant.slug == data.slug))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Slug já em uso")

    tenant = Tenant(nome=data.nome, slug=data.slug, plano=data.plano)
    db.add(tenant)
    await log_audit(db, tenant_id=None, user_id=current_user.id,
                    acao="tenant.create", entidade="Tenant",
                    dados_novos={"nome": data.nome, "slug": data.slug})
    await db.commit()
    await db.refresh(tenant)
    return TenantResponse.model_validate(tenant)


@router.put("/tenants/{tenant_id}", response_model=TenantResponse)
async def update_tenant(
    tenant_id: UUID, data: TenantUpdate,
    current_user: User = Depends(require_master()),
    db: AsyncSession = Depends(get_db),
):
    """Update a tenant (MASTER only)."""
    result = await db.execute(select(Tenant).where(Tenant.id == tenant_id))
    tenant = result.scalar_one_or_none()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant não encontrado")

    if data.ativo is not None:
        from app.core.security import verify_password
        if not data.master_password or not verify_password(data.master_password, current_user.senha_hash):
            raise HTTPException(status_code=401, detail="Senha master incorreta ou não fornecida")
        tenant.ativo = data.ativo

    if data.nome is not None: tenant.nome = data.nome
    if data.plano is not None: tenant.plano = data.plano
    if data.validade_acesso is not None: tenant.validade_acesso = data.validade_acesso
    if data.configuracoes is not None: tenant.configuracoes = data.configuracoes

    await db.commit()
    await db.refresh(tenant)
    return TenantResponse.model_validate(tenant)


@router.post("/tenants/{tenant_id}/admin", response_model=MessageResponse)
async def create_tenant_admin(
    tenant_id: UUID, data: TenantAdminCreate,
    current_user: User = Depends(require_master()),
    db: AsyncSession = Depends(get_db),
):
    """Create the first admin user for a tenant (MASTER only)."""
    tenant_result = await db.execute(select(Tenant).where(Tenant.id == tenant_id))
    tenant = tenant_result.scalar_one_or_none()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant não encontrado")

    existing = await db.execute(
        select(User).where(User.email == data.email, User.tenant_id == tenant_id)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="E-mail já cadastrado neste tenant")

    admin = User(
        tenant_id=tenant_id, nome=data.nome, email=data.email,
        senha_hash=hash_password(data.senha), role="ADMIN",
    )
    db.add(admin)
    await log_audit(db, tenant_id=tenant_id, user_id=current_user.id,
                    acao="tenant.admin_create", entidade="User",
                    dados_novos={"nome": data.nome, "email": data.email})
    await db.commit()
    return MessageResponse(message=f"Administrador criado para {tenant.nome}")


@router.get("/metrics")
async def get_global_metrics(
    current_user: User = Depends(require_master()),
    db: AsyncSession = Depends(get_db),
):
    """Get global usage metrics (MASTER only)."""
    total_tenants = (await db.execute(select(func.count(Tenant.id)))).scalar()
    active_tenants = (await db.execute(
        select(func.count(Tenant.id)).where(Tenant.ativo == True)
    )).scalar()
    total_users = (await db.execute(
        select(func.count(User.id)).where(User.role != "MASTER")
    )).scalar()
    return {
        "total_tenants": total_tenants,
        "active_tenants": active_tenants,
        "total_users": total_users,
    }

@router.post("/importacao/{tenant_id}/produtos", response_model=MessageResponse)
async def import_products_excel(
    tenant_id: UUID,
    file: UploadFile = File(...),
    current_user: User = Depends(require_master()),
    db: AsyncSession = Depends(get_db),
):
    """Import products from Excel template. Max 5MB."""
    contents = await file.read()
    if len(contents) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Arquivo muito grande. O limite é de 5MB.")
    
    t_result = await db.execute(select(Tenant).where(Tenant.id == tenant_id))
    tenant = t_result.scalars().first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant não encontrado.")

    try:
        df = pd.read_excel(io.BytesIO(contents))
    except Exception as e:
        raise HTTPException(status_code=400, detail="Erro ao ler o arquivo Excel. Verifique o formato.")

    required_cols = ["Nome", "Código Interno", "Código de Barras", "Princípio Ativo", "Família", "Fornecedor", "Unidade de Medida"]
    for col in required_cols:
        if col not in df.columns:
            raise HTTPException(status_code=400, detail=f"Coluna obrigatória não encontrada: {col}")

    if len(df) > 5000:
        raise HTTPException(status_code=400, detail="O arquivo possui mais de 5000 linhas. Por favor, divida o arquivo.")

    f_result = await db.execute(select(Fornecedor).where(Fornecedor.tenant_id == tenant_id))
    fornecedores_db = {f.razao_social.strip().lower(): f.id for f in f_result.scalars().all()}
    
    u_result = await db.execute(select(UnidadeMedida).where(UnidadeMedida.tenant_id == tenant_id))
    unidades_list = u_result.scalars().all()
    unidades_db = {u.nome.strip().lower(): u.id for u in unidades_list}
    for u in unidades_list:
        unidades_db[u.sigla.strip().lower()] = u.id

    fam_result = await db.execute(select(FamiliasProdutos).where(FamiliasProdutos.tenant_id == tenant_id))
    familias_db = {f.nome.strip().lower(): f.id for f in fam_result.scalars().all()}

    novos_produtos = []
    
    for index, row in df.iterrows():
        if pd.isna(row["Nome"]):
            continue

        nome = str(row["Nome"]).strip()
        cod_interno = str(row["Código Interno"]).strip() if not pd.isna(row["Código Interno"]) else None
        cod_barras = str(row["Código de Barras"]).strip() if not pd.isna(row["Código de Barras"]) else None
        principio = str(row["Princípio Ativo"]).strip() if not pd.isna(row["Princípio Ativo"]) else None
        
        fam_str = str(row["Família"]).strip() if not pd.isna(row["Família"]) else None
        forn_str = str(row["Fornecedor"]).strip() if not pd.isna(row["Fornecedor"]) else None
        un_str = str(row["Unidade de Medida"]).strip() if not pd.isna(row["Unidade de Medida"]) else None

        f_id = None
        u_id = None
        fam_id = None

        pendente = False
        importacao_dados = {}

        if forn_str and forn_str.lower() != "nan":
            if forn_str.lower() in fornecedores_db:
                f_id = fornecedores_db[forn_str.lower()]
            else:
                pendente = True
                importacao_dados["Fornecedor"] = forn_str

        if un_str and un_str.lower() != "nan":
            if un_str.lower() in unidades_db:
                u_id = unidades_db[un_str.lower()]
            else:
                pendente = True
                importacao_dados["Unidade de Medida"] = un_str

        if fam_str and fam_str.lower() != "nan":
            if fam_str.lower() in familias_db:
                fam_id = familias_db[fam_str.lower()]
            else:
                pendente = True
                importacao_dados["Família"] = fam_str

        produto = EstoqueProduto(
            tenant_id=tenant_id,
            nome=nome,
            codigo_interno=cod_interno if cod_interno != "nan" else None,
            codigo_barras=cod_barras if cod_barras != "nan" else None,
            principio_ativo=principio if principio != "nan" else None,
            fornecedor_id=f_id,
            unidade_medida_id=u_id,
            familia_id=fam_id,
            importacao_pendente=pendente,
            importacao_dados=importacao_dados if pendente else None,
            ativo=True
        )
        novos_produtos.append(produto)

    db.add_all(novos_produtos)
    await db.commit()

    await log_audit(db, current_user.id, "IMPORT_PRODUTOS_MASTER", f"Importados {len(novos_produtos)} produtos via Excel.", tenant_id=tenant_id)

    return MessageResponse(message=f"{len(novos_produtos)} produtos importados com sucesso.")
