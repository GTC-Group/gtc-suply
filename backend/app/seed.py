"""
GTC Software — Database Seed Script
Creates initial MASTER user and demo tenants for development.
Run: python -m app.seed
"""

import asyncio
from app.core.database import engine, Base, AsyncSessionLocal
from app.core.security import hash_password
from app.models.tenant import Tenant
from app.models.user import User
from app.models.access_group import GrupoAcesso
from app.models.stock import UnidadeMedida, TiposDescarte


async def seed():
    # Create all tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as db:
        from sqlalchemy import select

        # Check if already seeded
        existing = await db.execute(select(User).where(User.role == "MASTER"))
        if existing.scalar_one_or_none():
            print("Database already seeded. Skipping.")
            return

        # ── MASTER User ─────────────────────────────
        master = User(
            nome="Administrador Master",
            email="master@gtcsoftware.com",
            senha_hash=hash_password("master123"),
            role="MASTER",
            tenant_id=None,
        )
        db.add(master)

        # ── Tenant 1: Clínica Demo SP ────────────────
        tenant1 = Tenant(
            nome="Clínica Exemplo SP",
            slug="clinica-sp",
            plano="pro",
        )
        db.add(tenant1)
        await db.flush()

        # Admin for tenant 1
        admin1 = User(
            tenant_id=tenant1.id,
            nome="Admin Clínica SP",
            email="admin@clinica-sp.com",
            senha_hash=hash_password("admin123"),
            role="ADMIN",
        )
        db.add(admin1)

        # Access group for tenant 1
        grupo_farm = GrupoAcesso(
            tenant_id=tenant1.id,
            nome="Farmacêutico",
            descricao="Acesso completo ao módulo de estoque",
            permissoes=[
                "estoque.dashboard.visualizar",
                "estoque.produtos.visualizar", "estoque.produtos.criar", "estoque.produtos.editar",
                "estoque.estoques.visualizar", "estoque.estoques.criar",
                "estoque.fornecedores.visualizar", "estoque.fornecedores.criar",
                "estoque.entrada.visualizar", "estoque.entrada.criar",
                "estoque.saida.visualizar", "estoque.saida.criar",
                "estoque.transferencia.visualizar", "estoque.transferencia.criar",
                "estoque.devolucao.criar", "estoque.ajuste.criar",
                "estoque.relatorios.visualizar", "estoque.relatorios.exportar",
                "estoque.unidades.visualizar", "estoque.unidades.criar",
                "perfil.visualizar", "perfil.editar",
            ],
        )
        db.add(grupo_farm)
        await db.flush()

        # Regular user for tenant 1
        user1 = User(
            tenant_id=tenant1.id,
            nome="João Farmacêutico",
            email="joao@clinica-sp.com",
            senha_hash=hash_password("user123"),
            role="USER",
            grupo_acesso_id=grupo_farm.id,
        )
        db.add(user1)

        # Default units for tenant 1
        for nome, sigla in [("Unidade", "un"), ("Caixa", "cx"), ("Litro", "L"),
                            ("Miligrama", "mg"), ("Grama", "g"), ("Mililitro", "mL")]:
            db.add(UnidadeMedida(tenant_id=tenant1.id, nome=nome, sigla=sigla))
            
        # Default discard types for tenant 1
        for nome in ["Vencimento", "Quebra/Avaria", "Perda/Extravio", "Erro de dispensação"]:
            db.add(TiposDescarte(tenant_id=tenant1.id, nome=nome))

        # ── Tenant 2: Clínica Demo RJ ────────────────
        tenant2 = Tenant(
            nome="Clínica Exemplo RJ",
            slug="clinica-rj",
            plano="basic",
        )
        db.add(tenant2)
        await db.flush()

        admin2 = User(
            tenant_id=tenant2.id,
            nome="Admin Clínica RJ",
            email="admin@clinica-rj.com",
            senha_hash=hash_password("admin123"),
            role="ADMIN",
        )
        db.add(admin2)

        for nome, sigla in [("Unidade", "un"), ("Caixa", "cx"), ("Litro", "L")]:
            db.add(UnidadeMedida(tenant_id=tenant2.id, nome=nome, sigla=sigla))
            
        for nome in ["Vencimento", "Quebra/Avaria", "Perda/Extravio"]:
            db.add(TiposDescarte(tenant_id=tenant2.id, nome=nome))

        await db.commit()
        print("✅ Seed concluído com sucesso!")
        print("──────────────────────────────────────")
        print("MASTER:     master@gtcsoftware.com / master123")
        print("ADMIN SP:   admin@clinica-sp.com / admin123")
        print("USER SP:    joao@clinica-sp.com / user123")
        print("ADMIN RJ:   admin@clinica-rj.com / admin123")
        print("──────────────────────────────────────")


if __name__ == "__main__":
    asyncio.run(seed())
