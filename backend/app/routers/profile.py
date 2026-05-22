"""
GTC Software — Profile Router
User profile management: view, update, change password, upload avatar.
"""

import os
import uuid
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.config import settings
from app.core.security import get_current_user, verify_password, hash_password
from app.models.user import User
from app.schemas.user import UserResponse, ProfileUpdate, PasswordChange
from app.schemas.auth import MessageResponse

router = APIRouter()


@router.get("/", response_model=UserResponse)
async def get_profile(current_user: User = Depends(get_current_user)):
    """Get current user's profile."""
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


@router.put("/", response_model=UserResponse)
async def update_profile(
    data: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update current user's profile (name only)."""
    if data.nome is not None:
        current_user.nome = data.nome

    await db.commit()
    await db.refresh(current_user)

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


@router.put("/password", response_model=MessageResponse)
async def change_password(
    data: PasswordChange,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Change current user's password."""
    if not verify_password(data.senha_atual, current_user.senha_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Senha atual incorreta",
        )

    if data.nova_senha != data.confirmar_senha:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nova senha e confirmação não coincidem",
        )

    if len(data.nova_senha) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A nova senha deve ter pelo menos 6 caracteres",
        )

    current_user.senha_hash = hash_password(data.nova_senha)
    await db.commit()

    return MessageResponse(message="Senha alterada com sucesso.")


@router.post("/avatar", response_model=UserResponse)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upload profile avatar image."""
    # Validate file type
    allowed_types = ["image/jpeg", "image/png", "image/webp"]
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Formato de imagem não suportado. Use JPG, PNG ou WebP.",
        )

    # Validate file size
    contents = await file.read()
    if len(contents) > settings.max_file_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Imagem muito grande. Máximo: {settings.MAX_FILE_SIZE_MB}MB",
        )

    # Generate unique filename
    ext = file.filename.split(".")[-1] if file.filename else "jpg"
    filename = f"{uuid.uuid4()}.{ext}"
    avatars_dir = os.path.join(settings.UPLOAD_DIR, "avatars")
    os.makedirs(avatars_dir, exist_ok=True)
    filepath = os.path.join(avatars_dir, filename)

    # Delete old avatar if exists
    if current_user.foto_perfil_url:
        old_path = current_user.foto_perfil_url.lstrip("/")
        if os.path.exists(old_path):
            try:
                os.remove(old_path)
            except OSError:
                pass

    # Save file
    with open(filepath, "wb") as f:
        f.write(contents)

    # Update user
    current_user.foto_perfil_url = f"/uploads/avatars/{filename}"
    await db.commit()
    await db.refresh(current_user)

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
