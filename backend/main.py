"""
GTC Software — Backend Application
Sistema de Gestão para Clínicas (SaaS Multitenant)
"""

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import os
import traceback

from app.core.config import settings
from app.core.database import engine, Base
from app.core.multitenant import TenantMiddleware
from app.routers import auth, profile, users, access_groups, master, tenant_config, ativos
from app.routers.estoque import (
    estoques,
    fornecedores,
    unidades_medida,
    produtos,
    movimentacoes,
    saldos,
    relatorios,
    dashboard as estoque_dashboard,
    familias,
    tipos_descarte,
    indicadores,
    localidades,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events."""
    # Create upload directory if it doesn't exist
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(os.path.join(settings.UPLOAD_DIR, "avatars"), exist_ok=True)
    os.makedirs(os.path.join(settings.UPLOAD_DIR, "ativos"), exist_ok=True)
    os.makedirs(os.path.join(settings.UPLOAD_DIR, "manutencoes"), exist_ok=True)

    # Create all tables on startup (dev mode)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="Sistema de Gestão para Clínicas — SaaS Multitenant",
    version="1.0.0",
    lifespan=lifespan,
    redirect_slashes=False,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Tenant middleware
app.add_middleware(TenantMiddleware)

# Static files for uploads
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")


# ── Global exception handler for better debugging ────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Log full traceback for unhandled exceptions."""
    tb = traceback.format_exc()
    print(f"\n{'='*60}")
    print(f"UNHANDLED EXCEPTION on {request.method} {request.url.path}")
    print(f"{'='*60}")
    print(tb)
    print(f"{'='*60}\n")
    return JSONResponse(
        status_code=500,
        content={"detail": f"Erro interno do servidor: {str(exc)}"},
    )


# ── Routers ──────────────────────────────────────────────
app.include_router(auth.router, prefix="/api/auth", tags=["Autenticação"])
app.include_router(profile.router, prefix="/api/profile", tags=["Perfil"])
app.include_router(users.router, prefix="/api/users", tags=["Usuários"])
app.include_router(access_groups.router, prefix="/api/access-groups", tags=["Grupos de Acesso"])
app.include_router(master.router, prefix="/api/master", tags=["Painel Master"])
app.include_router(tenant_config.router, prefix="/api/tenant/config", tags=["Configurações do Tenant"])
app.include_router(ativos.router, prefix="/api/ativos", tags=["Ativos"])

# Estoque sub-routers
app.include_router(estoques.router, prefix="/api/estoque/estoques", tags=["Estoques Físicos"])
app.include_router(localidades.router, prefix="/api/estoque/estoques/{estoque_id}/localidades", tags=["Localidades de Estoque"])
app.include_router(fornecedores.router, prefix="/api/estoque/fornecedores", tags=["Fornecedores"])
app.include_router(unidades_medida.router, prefix="/api/estoque/unidades-medida", tags=["Unidades de Medida"])
app.include_router(produtos.router, prefix="/api/estoque/produtos", tags=["Produtos"])
app.include_router(familias.router, prefix="/api/estoque/familias", tags=["Famílias de Produtos"])
app.include_router(movimentacoes.router, prefix="/api/estoque/movimentacoes", tags=["Movimentações"])
app.include_router(tipos_descarte.router, prefix="/api/estoque/tipos-descarte", tags=["Tipos de Descarte"])
app.include_router(saldos.router, prefix="/api/estoque/saldos", tags=["Saldos"])
app.include_router(relatorios.router, prefix="/api/estoque/relatorios", tags=["Relatórios"])
app.include_router(estoque_dashboard.router, prefix="/api/estoque/dashboard", tags=["Dashboard Estoque"])
app.include_router(indicadores.router, prefix="/api/estoque/indicadores", tags=["Indicadores de Estoque"])


@app.get("/api/health")
async def health_check():
    return {"status": "ok", "app": settings.APP_NAME}
