"""
GTC Software — Produtos Router
CRUD for product catalog with search and pagination.
"""

from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from decimal import Decimal

from app.core.database import get_db
from app.core.multitenant import tenant_filter
from app.core.permissions import require_permission
from app.models.stock import EstoqueProduto, EstoqueSaldo
from app.models.user import User
from app.schemas.stock import ProdutoCreate, ProdutoUpdate, ProdutoResponse, ProdutoListResponse

router = APIRouter()

def _build_produto_response(p: EstoqueProduto, saldo_total: Decimal) -> ProdutoResponse:
    return ProdutoResponse(
        id=p.id, nome=p.nome, descricao=p.descricao,
        codigo_interno=p.codigo_interno, codigo_barras=p.codigo_barras,
        fornecedor_id=p.fornecedor_id,
        fornecedor_nome=p.fornecedor.razao_social if p.fornecedor else None,
        unidade_medida_id=p.unidade_medida_id,
        unidade_medida_sigla=p.unidade_medida.sigla if p.unidade_medida else None,
        familia_id=p.familia_id,
        familia_nome=p.familia.nome if p.familia else None,
        principio_ativo=p.principio_ativo,
        estoque_minimo=p.estoque_minimo, estoque_maximo=p.estoque_maximo,
        ponto_pedido=p.ponto_pedido, 
        ponto_pedido_recomendado=p.ponto_pedido_recomendado,
        demanda=p.demanda,
        controla_lote=p.controla_lote,
        controla_validade=p.controla_validade, ativo=p.ativo,
        importacao_pendente=p.importacao_pendente,
        importacao_dados=p.importacao_dados,
        criado_em=p.criado_em, saldo_total=saldo_total,
    )

@router.get("/", response_model=ProdutoListResponse)
async def list_produtos(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=500),
    search: str | None = None,
    ativo: bool | None = None,
    fornecedor_id: UUID | None = None,
    current_user: User = Depends(require_permission("estoque.produtos.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    query = tenant_filter(select(EstoqueProduto), EstoqueProduto).options(
        selectinload(EstoqueProduto.fornecedor),
        selectinload(EstoqueProduto.unidade_medida),
        selectinload(EstoqueProduto.familia)
    )
    
    if search:
        search_term = search.strip()
        if len(search_term) == 3:
            # Busca starts with
            query = query.where(
                (EstoqueProduto.nome.ilike(f"{search_term}%")) |
                (EstoqueProduto.codigo_interno.ilike(f"{search_term}%")) |
                (EstoqueProduto.codigo_barras.ilike(f"{search_term}%"))
            )
        else:
            # Busca contains
            query = query.where(
                (EstoqueProduto.nome.ilike(f"%{search_term}%")) |
                (EstoqueProduto.codigo_interno.ilike(f"%{search_term}%")) |
                (EstoqueProduto.codigo_barras.ilike(f"%{search_term}%"))
            )
            
    if ativo is not None:
        query = query.where(EstoqueProduto.ativo == ativo)
    if fornecedor_id:
        query = query.where(EstoqueProduto.fornecedor_id == fornecedor_id)

    count_q = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_q)).scalar()

    query = query.order_by(EstoqueProduto.nome).offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    produtos = result.scalars().all()

    items = []
    for p in produtos:
        # Calculate total balance across all locations
        saldo_q = select(func.coalesce(func.sum(EstoqueSaldo.quantidade_atual), 0)).where(
            EstoqueSaldo.produto_id == p.id
        )
        saldo_total = (await db.execute(saldo_q)).scalar()
        items.append(_build_produto_response(p, saldo_total))

    return ProdutoListResponse(items=items, total=total, page=page, page_size=page_size)


@router.get("/{produto_id}", response_model=ProdutoResponse)
async def get_produto(
    produto_id: UUID,
    current_user: User = Depends(require_permission("estoque.produtos.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    query = tenant_filter(
        select(EstoqueProduto).where(EstoqueProduto.id == produto_id), EstoqueProduto
    ).options(
        selectinload(EstoqueProduto.fornecedor),
        selectinload(EstoqueProduto.unidade_medida),
        selectinload(EstoqueProduto.familia)
    )
    result = await db.execute(query)
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(status_code=404, detail="Produto não encontrado")

    saldo_q = select(func.coalesce(func.sum(EstoqueSaldo.quantidade_atual), 0)).where(
        EstoqueSaldo.produto_id == p.id
    )
    saldo_total = (await db.execute(saldo_q)).scalar()

    return _build_produto_response(p, saldo_total)


@router.post("/", response_model=ProdutoResponse, status_code=201)
async def create_produto(
    data: ProdutoCreate,
    current_user: User = Depends(require_permission("estoque.produtos.criar")),
    db: AsyncSession = Depends(get_db),
):
    produto = EstoqueProduto(tenant_id=current_user.tenant_id, **data.model_dump())
    db.add(produto)
    await db.commit()
    
    # Reload with relationships
    return await get_produto(produto.id, current_user, db)


@router.put("/{produto_id}", response_model=ProdutoResponse)
async def update_produto(
    produto_id: UUID, data: ProdutoUpdate,
    current_user: User = Depends(require_permission("estoque.produtos.editar")),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(tenant_filter(
        select(EstoqueProduto).where(EstoqueProduto.id == produto_id), EstoqueProduto
    ))
    produto = result.scalar_one_or_none()
    if not produto:
        raise HTTPException(status_code=404, detail="Produto não encontrado")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(produto, key, value)
    await db.commit()
    
    # Reload with relationships
    return await get_produto(produto.id, current_user, db)
from typing import List
from app.models.stock import Fornecedor, FamiliasProdutos, UnidadeMedida
from app.schemas.auth import MessageResponse

@router.get("/pendentes/importacao", response_model=List[ProdutoResponse])
async def list_pendentes(
    current_user: User = Depends(require_permission("estoque.produtos.visualizar")),
    db: AsyncSession = Depends(get_db),
):
    """List products that are pending import link resolution."""
    q = select(EstoqueProduto).where(
        EstoqueProduto.tenant_id == current_user.tenant_id,
        EstoqueProduto.importacao_pendente == True
    ).options(
        selectinload(EstoqueProduto.fornecedor),
        selectinload(EstoqueProduto.unidade_medida),
        selectinload(EstoqueProduto.familia)
    )
    result = await db.execute(q)
    produtos = result.scalars().all()
    
    return [_build_produto_response(p, Decimal(0)) for p in produtos]

@router.post("/{produto_id}/resolver-pendencia", response_model=ProdutoResponse)
async def resolver_pendencia(
    produto_id: UUID,
    data: ProdutoUpdate,
    current_user: User = Depends(require_permission("estoque.produtos.editar")),
    db: AsyncSession = Depends(get_db),
):
    """Resolve a single pending product."""
    result = await db.execute(tenant_filter(
        select(EstoqueProduto).where(EstoqueProduto.id == produto_id), EstoqueProduto
    ))
    produto = result.scalar_one_or_none()
    if not produto:
        raise HTTPException(status_code=404, detail="Produto não encontrado")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(produto, key, value)
    
    produto.importacao_pendente = False
    produto.importacao_dados = None
    
    await db.commit()
    return await get_produto(produto.id, current_user, db)

@router.post("/resolver-todas-pendencias/importacao", response_model=MessageResponse)
async def resolver_todas_pendencias(
    current_user: User = Depends(require_permission("estoque.produtos.editar")),
    db: AsyncSession = Depends(get_db),
):
    """Link all pending products to a default IMPORTAÇÃO entity."""
    forn_q = select(Fornecedor).where(
        Fornecedor.tenant_id == current_user.tenant_id,
        Fornecedor.razao_social == "IMPORTAÇÃO"
    )
    forn = (await db.execute(forn_q)).scalars().first()
    if not forn:
        forn = Fornecedor(tenant_id=current_user.tenant_id, razao_social="IMPORTAÇÃO")
        db.add(forn)

    fam_q = select(FamiliasProdutos).where(
        FamiliasProdutos.tenant_id == current_user.tenant_id,
        FamiliasProdutos.nome == "IMPORTAÇÃO"
    )
    fam = (await db.execute(fam_q)).scalars().first()
    if not fam:
        fam = FamiliasProdutos(tenant_id=current_user.tenant_id, nome="IMPORTAÇÃO")
        db.add(fam)
        
    un_q = select(UnidadeMedida).where(
        UnidadeMedida.tenant_id == current_user.tenant_id,
        UnidadeMedida.sigla == "UN"
    )
    un = (await db.execute(un_q)).scalars().first()
    if not un:
        un = UnidadeMedida(tenant_id=current_user.tenant_id, nome="Unidade", sigla="UN")
        db.add(un)

    await db.flush()

    q = select(EstoqueProduto).where(
        EstoqueProduto.tenant_id == current_user.tenant_id,
        EstoqueProduto.importacao_pendente == True
    )
    result = await db.execute(q)
    produtos = result.scalars().all()
    
    if not produtos:
        return MessageResponse(message="Nenhuma pendência encontrada.")

    for p in produtos:
        if not p.fornecedor_id:
            p.fornecedor_id = forn.id
        if not p.familia_id:
            p.familia_id = fam.id
        if not p.unidade_medida_id:
            p.unidade_medida_id = un.id
        p.importacao_pendente = False
        p.importacao_dados = None

    await db.commit()
    return MessageResponse(message=f"{len(produtos)} produtos resolvidos automaticamente.")
