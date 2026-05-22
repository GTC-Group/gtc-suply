import sys

with open('backend/app/routers/master.py', 'r', encoding='utf-8') as f:
    content = f.read()

imports = '''import io
import pandas as pd
from fastapi import UploadFile, File
from app.models.stock import Fornecedor, UnidadeMedida, FamiliasProdutos, EstoqueProduto
'''

route = '''
@router.post("/importacao/{tenant_id}/produtos", response_model=MessageResponse)
async def import_products_excel(
    tenant_id: UUID,
    file: UploadFile = File(...),
    current_user: User = Depends(require_master()),
    db: AsyncSession = Depends(get_db),
):
    \"\"\"Import products from Excel template. Max 5MB.\"\"\"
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
'''

# insert imports after line 13
lines = content.split('\\n')
lines.insert(13, imports)
new_content = '\\n'.join(lines) + route

with open('backend/app/routers/master.py', 'w', encoding='utf-8') as f:
    f.write(new_content)
