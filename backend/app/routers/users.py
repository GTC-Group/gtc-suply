"""
GTC Software — Users Router
User management endpoints with tenant isolation.
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from typing import Optional
from uuid import UUID

from app.core.database import get_db
from app.core.security import get_current_user, hash_password
from app.models.user import User
from app.models.access_group import GrupoAcesso
from app.schemas.user import (
    UserResponse, 
    UserCreate, 
    UserUpdate, 
    UserStatusUpdate, 
    UserListResponse
)
from app.schemas.auth import MessageResponse
from app.utils.audit import log_audit

router = APIRouter()


@router.get("/", response_model=UserListResponse)
async def list_users(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=500),
    search: Optional[str] = None,
    ativo: Optional[bool] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    List users with pagination and filters.
    Enforces tenant isolation: users only see others from the same tenant.
    MASTER users can see all users (if tenant_id is not filtered).
    """
    offset = (page - 1) * page_size
    
    query = select(User)
    
    # Tenant isolation
    if current_user.role != "MASTER":
        query = query.where(User.tenant_id == current_user.tenant_id)
    
    # Filters
    if search:
        query = query.where(
            or_(
                User.nome.ilike(f"%{search}%"),
                User.email.ilike(f"%{search}%")
            )
        )
    
    if ativo is not None:
        query = query.where(User.ativo == ativo)
    
    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar() or 0
    
    # Get items
    query = query.order_by(User.nome).offset(offset).limit(page_size)
    result = await db.execute(query)
    users = result.scalars().all()
    
    # Format response
    items = []
    for u in users:
        items.append(UserResponse(
            id=u.id,
            tenant_id=u.tenant_id,
            nome=u.nome,
            email=u.email,
            foto_perfil_url=u.foto_perfil_url,
            ativo=u.ativo,
            role=u.role,
            grupo_acesso_id=u.grupo_acesso_id,
            grupo_acesso_nome=u.grupo_acesso.nome if u.grupo_acesso else None,
            criado_em=u.criado_em
        ))
    
    return UserListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size
    )


@router.post("/", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user(
    data: UserCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Create a new user.
    Only ADMIN or MASTER can create users.
    ADMINs can only create users for their own tenant.
    """
    if current_user.role not in ["ADMIN", "MASTER"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você não tem permissão para criar usuários."
        )
    
    # Check if email already exists
    existing_user = await db.execute(select(User).where(User.email == data.email))
    if existing_user.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Este e-mail já está cadastrado."
        )
    
    # Create user object
    new_user = User(
        nome=data.nome,
        email=data.email,
        senha_hash=hash_password(data.senha),
        role=data.role if current_user.role == "MASTER" else "USER",
        tenant_id=current_user.tenant_id,
        grupo_acesso_id=data.grupo_acesso_id,
        ativo=True
    )
    
    # Validate access group if provided
    if data.grupo_acesso_id:
        group = await db.get(GrupoAcesso, data.grupo_acesso_id)
        if not group or (current_user.role != "MASTER" and group.tenant_id != current_user.tenant_id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Grupo de acesso inválido."
            )
    
    db.add(new_user)
    await db.flush()
    
    # Audit log
    await log_audit(
        db,
        tenant_id=current_user.tenant_id,
        user_id=current_user.id,
        acao="user.create",
        entidade="User",
        entidade_id=str(new_user.id),
        dados_novos={"email": new_user.email, "role": new_user.role}
    )
    
    await db.commit()
    await db.refresh(new_user)
    
    return UserResponse(
        id=new_user.id,
        tenant_id=new_user.tenant_id,
        nome=new_user.nome,
        email=new_user.email,
        foto_perfil_url=new_user.foto_perfil_url,
        ativo=new_user.ativo,
        role=new_user.role,
        grupo_acesso_id=new_user.grupo_acesso_id,
        grupo_acesso_nome=new_user.grupo_acesso.nome if new_user.grupo_acesso else None,
        criado_em=new_user.criado_em
    )


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get details of a specific user."""
    query = select(User).where(User.id == user_id)
    
    if current_user.role != "MASTER":
        query = query.where(User.tenant_id == current_user.tenant_id)
        
    result = await db.execute(query)
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuário não encontrado."
        )
        
    return UserResponse(
        id=user.id,
        tenant_id=user.tenant_id,
        nome=user.nome,
        email=user.email,
        foto_perfil_url=user.foto_perfil_url,
        ativo=user.ativo,
        role=user.role,
        grupo_acesso_id=user.grupo_acesso_id,
        grupo_acesso_nome=user.grupo_acesso.nome if user.grupo_acesso else None,
        criado_em=user.criado_em
    )


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: UUID,
    data: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Update user information."""
    if current_user.role not in ["ADMIN", "MASTER"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você não tem permissão para editar usuários."
        )
        
    # Find user
    query = select(User).where(User.id == user_id)
    if current_user.role != "MASTER":
        query = query.where(User.tenant_id == current_user.tenant_id)
        
    result = await db.execute(query)
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuário não encontrado."
        )
    
    # Update fields
    if data.nome is not None:
        user.nome = data.nome
    if data.email is not None:
        # Check if email is being changed and if new email exists
        if data.email != user.email:
            existing = await db.execute(select(User).where(User.email == data.email))
            if existing.scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Este e-mail já está em uso por outro usuário."
                )
            user.email = data.email
    
    if data.grupo_acesso_id is not None:
        if data.grupo_acesso_id:
            group = await db.get(GrupoAcesso, data.grupo_acesso_id)
            if not group or (current_user.role != "MASTER" and group.tenant_id != current_user.tenant_id):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Grupo de acesso inválido."
                )
            user.grupo_acesso_id = data.grupo_acesso_id
        else:
            user.grupo_acesso_id = None

    await log_audit(
        db,
        tenant_id=current_user.tenant_id,
        user_id=current_user.id,
        acao="user.update",
        entidade="User",
        entidade_id=str(user.id)
    )
    
    await db.commit()
    await db.refresh(user)
    
    return UserResponse(
        id=user.id,
        tenant_id=user.tenant_id,
        nome=user.nome,
        email=user.email,
        foto_perfil_url=user.foto_perfil_url,
        ativo=user.ativo,
        role=user.role,
        grupo_acesso_id=user.grupo_acesso_id,
        grupo_acesso_nome=user.grupo_acesso.nome if user.grupo_acesso else None,
        criado_em=user.criado_em
    )


@router.patch("/{user_id}/status", response_model=UserResponse)
async def update_user_status(
    user_id: UUID,
    data: UserStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Activate or deactivate a user."""
    if current_user.role not in ["ADMIN", "MASTER"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você não tem permissão para alterar o status de usuários."
        )
        
    # Prevent deactivating yourself
    if user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Você não pode desativar seu próprio usuário."
        )
        
    query = select(User).where(User.id == user_id)
    if current_user.role != "MASTER":
        query = query.where(User.tenant_id == current_user.tenant_id)
        
    result = await db.execute(query)
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuário não encontrado."
        )
        
    user.ativo = data.ativo
    
    await log_audit(
        db,
        tenant_id=current_user.tenant_id,
        user_id=current_user.id,
        acao="user.status_update",
        entidade="User",
        entidade_id=str(user.id),
        dados_novos={"ativo": data.ativo}
    )
    
    await db.commit()
    await db.refresh(user)
    
    return UserResponse(
        id=user.id,
        tenant_id=user.tenant_id,
        nome=user.nome,
        email=user.email,
        foto_perfil_url=user.foto_perfil_url,
        ativo=user.ativo,
        role=user.role,
        grupo_acesso_id=user.grupo_acesso_id,
        grupo_acesso_nome=user.grupo_acesso.nome if user.grupo_acesso else None,
        criado_em=user.criado_em
    )


@router.delete("/{user_id}", response_model=MessageResponse)
async def delete_user(
    user_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Delete a user."""
    if current_user.role not in ["ADMIN", "MASTER"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você não tem permissão para excluir usuários."
        )
        
    if user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Você não pode excluir seu próprio usuário."
        )
        
    query = select(User).where(User.id == user_id)
    if current_user.role != "MASTER":
        query = query.where(User.tenant_id == current_user.tenant_id)
        
    result = await db.execute(query)
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuário não encontrado."
        )
        
    await db.delete(user)
    
    await log_audit(
        db,
        tenant_id=current_user.tenant_id,
        user_id=current_user.id,
        acao="user.delete",
        entidade="User",
        entidade_id=str(user_id),
        dados_anteriores={"email": user.email}
    )
    
    await db.commit()
    
    return MessageResponse(message="Usuário excluído com sucesso.")
