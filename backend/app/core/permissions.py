"""
GTC Software — Permission System
Granular permission checking for routes and operations.
"""

from functools import wraps
from typing import Optional
from fastapi import Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.security import get_current_user


# ── Available Permissions ──────────────────────────────────
# Organized by module for the frontend permission grid

AVAILABLE_PERMISSIONS = {
    "estoque": {
        "label": "Controle de Estoque",
        "permissions": {
            "estoque.dashboard.visualizar": "Visualizar dashboard do estoque",
            "estoque.produtos.visualizar": "Visualizar produtos",
            "estoque.produtos.criar": "Criar produtos",
            "estoque.produtos.editar": "Editar produtos",
            "estoque.produtos.desativar": "Desativar produtos",
            "estoque.estoques.visualizar": "Visualizar estoques físicos",
            "estoque.estoques.criar": "Criar estoques físicos",
            "estoque.estoques.editar": "Editar estoques físicos",
            "estoque.fornecedores.visualizar": "Visualizar fornecedores",
            "estoque.fornecedores.criar": "Criar fornecedores",
            "estoque.fornecedores.editar": "Editar fornecedores",
            "estoque.entrada.visualizar": "Visualizar entradas",
            "estoque.entrada.criar": "Registrar entradas",
            "estoque.saida.visualizar": "Visualizar saídas",
            "estoque.saida.criar": "Registrar saídas",
            "estoque.transferencia.visualizar": "Visualizar transferências",
            "estoque.transferencia.criar": "Registrar transferências",
            "estoque.devolucao.criar": "Registrar devoluções",
            "estoque.ajuste.criar": "Registrar ajustes de estoque",
            "estoque.relatorios.visualizar": "Visualizar relatórios",
            "estoque.relatorios.exportar": "Exportar relatórios (CSV/PDF)",
            "estoque.unidades.visualizar": "Visualizar unidades de medida",
            "estoque.unidades.criar": "Criar unidades de medida",
            "estoque.unidades.editar": "Editar unidades de medida",
            "estoque.localidades.visualizar": "Visualizar localidades (prateleiras, armários)",
            "estoque.localidades.criar": "Criar localidades",
            "estoque.localidades.editar": "Editar localidades",
            "estoque.localidades.desativar": "Desativar localidades",
        },
    },
    "configuracoes": {
        "label": "Configurações",
        "permissions": {
            "configuracoes.usuarios.visualizar": "Visualizar usuários",
            "configuracoes.usuarios.criar": "Criar usuários",
            "configuracoes.usuarios.editar": "Editar usuários",
            "configuracoes.usuarios.desativar": "Desativar/reativar usuários",
            "configuracoes.grupos.visualizar": "Visualizar grupos de acesso",
            "configuracoes.grupos.criar": "Criar grupos de acesso",
            "configuracoes.grupos.editar": "Editar grupos de acesso",
            "configuracoes.grupos.excluir": "Excluir grupos de acesso",
        },
    },
    "perfil": {
        "label": "Perfil",
        "permissions": {
            "perfil.visualizar": "Visualizar próprio perfil",
            "perfil.editar": "Editar próprio perfil",
        },
    },
}


def get_all_permissions_flat() -> list[str]:
    """Return a flat list of all available permission keys."""
    permissions = []
    for module in AVAILABLE_PERMISSIONS.values():
        permissions.extend(module["permissions"].keys())
    return permissions


def get_permissions_tree() -> dict:
    """Return the full permissions tree for the frontend permission grid."""
    return AVAILABLE_PERMISSIONS


async def check_user_permission(user, permission: str, db: AsyncSession) -> bool:
    """
    Check if a user has a specific permission through their access group.
    MASTER users always have all permissions.
    ADMIN users of a tenant have all permissions within their tenant.
    """
    if user.role == "MASTER":
        return True

    if user.role == "ADMIN":
        return True

    if not user.grupo_acesso_id:
        return False

    from app.models.access_group import GrupoAcesso
    result = await db.execute(
        select(GrupoAcesso).where(GrupoAcesso.id == user.grupo_acesso_id)
    )
    grupo = result.scalar_one_or_none()

    if not grupo:
        return False

    return permission in (grupo.permissoes or [])


def require_permission(permission: str):
    """
    Dependency factory that checks if the current user has a specific permission.
    Usage: @router.get("/", dependencies=[Depends(require_permission("estoque.produtos.visualizar"))])
    """
    async def permission_checker(
        current_user=Depends(get_current_user),
        db: AsyncSession = Depends(get_db),
    ):
        has_perm = await check_user_permission(current_user, permission, db)
        if not has_perm:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permissão necessária: {permission}",
            )
        return current_user

    return permission_checker


def require_master():
    """Dependency that ensures the current user has MASTER role."""
    async def master_checker(current_user=Depends(get_current_user)):
        if current_user.role != "MASTER":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso restrito ao administrador master",
            )
        return current_user

    return master_checker


def require_admin():
    """Dependency that ensures the current user has ADMIN or MASTER role."""
    async def admin_checker(current_user=Depends(get_current_user)):
        if current_user.role not in ("ADMIN", "MASTER"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Acesso restrito a administradores",
            )
        return current_user

    return admin_checker
