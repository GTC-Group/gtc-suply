"""
GTC Software — Auth Router
Authentication endpoints: login, refresh, forgot/reset password.
"""

from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.security import (
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
    create_password_reset_token,
    hash_password,
    get_current_user,
)
from app.models.user import User
from app.models.tenant import Tenant
from app.schemas.auth import (
    LoginRequest,
    TokenResponse,
    RefreshTokenRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    MessageResponse,
)
from app.schemas.user import UserResponse
from app.utils.audit import log_audit

router = APIRouter()


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, request: Request, db: AsyncSession = Depends(get_db)):
    """Authenticate user and return JWT tokens."""
    # Find user by email
    result = await db.execute(select(User).where(User.email == data.email))
    user = result.scalar_one_or_none()

    if not user or not verify_password(data.senha, user.senha_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="E-mail ou senha incorretos",
        )

    if not user.ativo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Usuário desativado. Entre em contato com o administrador.",
        )

    # Check tenant is active (for non-MASTER users)
    if user.role != "MASTER" and user.tenant_id:
        tenant_result = await db.execute(
            select(Tenant).where(Tenant.id == user.tenant_id)
        )
        tenant = tenant_result.scalar_one_or_none()
        if not tenant or not tenant.ativo:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Clínica desativada. Entre em contato com o suporte.",
            )

    # Get user permissions
    permissions = []
    if user.grupo_acesso and user.grupo_acesso.permissoes:
        permissions = user.grupo_acesso.permissoes

    # Create tokens
    token_data = {
        "sub": str(user.id),
        "tenant_id": str(user.tenant_id) if user.tenant_id else None,
        "role": user.role,
        "permissions": permissions,
    }
    access_token = create_access_token(token_data)
    refresh_token = create_refresh_token(token_data)

    # Audit log
    await log_audit(
        db,
        tenant_id=user.tenant_id,
        user_id=user.id,
        acao="auth.login",
        entidade="User",
        entidade_id=str(user.id),
        ip=request.client.host if request.client else None,
    )
    await db.commit()

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(data: RefreshTokenRequest, db: AsyncSession = Depends(get_db)):
    """Refresh access token using refresh token."""
    payload = decode_token(data.refresh_token)

    if payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token de refresh inválido",
        )

    user_id = payload.get("sub")
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if not user or not user.ativo:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário não encontrado ou inativo",
        )

    permissions = []
    if user.grupo_acesso and user.grupo_acesso.permissoes:
        permissions = user.grupo_acesso.permissoes

    token_data = {
        "sub": str(user.id),
        "tenant_id": str(user.tenant_id) if user.tenant_id else None,
        "role": user.role,
        "permissions": permissions,
    }

    return TokenResponse(
        access_token=create_access_token(token_data),
        refresh_token=create_refresh_token(token_data),
    )


@router.post("/forgot-password", response_model=MessageResponse)
async def forgot_password(data: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)):
    """Send password reset email (dev: logs to console)."""
    result = await db.execute(select(User).where(User.email == data.email))
    user = result.scalar_one_or_none()

    # Always return success to avoid email enumeration
    if user:
        reset_token = create_password_reset_token(data.email)
        # In dev mode, print to console
        print(f"\n{'='*50}")
        print(f"PASSWORD RESET TOKEN for {data.email}:")
        print(f"{reset_token}")
        print(f"{'='*50}\n")

    return MessageResponse(
        message="Se o e-mail estiver cadastrado, você receberá as instruções de recuperação."
    )


@router.post("/reset-password", response_model=MessageResponse)
async def reset_password(data: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    """Reset password using token."""
    payload = decode_token(data.token)

    if payload.get("type") != "password_reset":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Token de recuperação inválido",
        )

    email = payload.get("sub")
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuário não encontrado",
        )

    user.senha_hash = hash_password(data.nova_senha)
    await db.commit()

    return MessageResponse(message="Senha alterada com sucesso.")


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    """Get current authenticated user."""
    return UserResponse(
        id=current_user.id,
        tenant_id=current_user.tenant_id,
        nome=current_user.nome,
        email=current_user.email,
        foto_perfil_url=current_user.foto_perfil_url,
        ativo=current_user.ativo,
        role=current_user.role,
        grupo_acesso_id=current_user.grupo_acesso_id,
        grupo_acesso_nome=current_user.grupo_acesso.nome if current_user.grupo_acesso else None,
        criado_em=current_user.criado_em,
    )
