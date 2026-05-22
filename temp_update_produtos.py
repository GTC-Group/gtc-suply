import sys
import re

with open('frontend/src/pages/estoque/produtos/Produtos.jsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Add states
states_str = "  const [pendentes, setPendentes] = useState([]);\n  const [pendentesModalOpen, setPendentesModalOpen] = useState(false);\n  const [resolvingPendencias, setResolvingPendencias] = useState(false);\n"
content = content.replace("  const toast = useToast();", states_str + "  const toast = useToast();")

# Add loadPendentes
load_fn = """  const loadPendentes = async () => {
    try {
      const res = await api.get('/estoque/produtos/pendentes/importacao');
      setPendentes(res.data);
    } catch (e) { console.error('Erro ao buscar pendentes', e); }
  };

  useEffect(() => { loadPendentes(); }, []);
"""
content = content.replace("  useEffect(() => { load(); loadSelects(); }, []);", "  useEffect(() => { load(); loadSelects(); }, []);\n" + load_fn)

# Add resolution functions
res_fns = """
  const handleResolveSingle = async (pId, updates) => {
    try {
      await api.post(/estoque/produtos/36700/resolver-pendencia, updates);
      toast.success('Produto vinculado!');
      loadPendentes();
      load();
    } catch (e) { toast.error('Erro ao vincular produto'); }
  };

  const handleResolveAll = async () => {
    setResolvingPendencias(true);
    try {
      const res = await api.post('/estoque/produtos/resolver-todas-pendencias/importacao');
      toast.success(res.data.message);
      setPendentesModalOpen(false);
      loadPendentes();
      load();
    } catch (e) { toast.error('Erro ao resolver pendências'); }
    finally { setResolvingPendencias(false); }
  };
"""
content = content.replace("  const openNew = () => { ", res_fns + "\n  const openNew = () => { ")

# Add banner
banner = """
      {pendentes.length > 0 && (
        <div style={{ background: '#ffeded', border: '1px solid #ffcccc', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ color: '#cc0000', fontWeight: '500' }}>
            ⚠️ Você possui {pendentes.length} produtos importados aguardando vinculação de Fornecedor/Família/Unidade.
          </div>
          <Button variant="danger" size="sm" onClick={() => setPendentesModalOpen(true)}>Resolver Pendências</Button>
        </div>
      )}
"""
content = content.replace("      <PageHeader title=\"Produtos\"", banner + "      <PageHeader title=\"Produtos\"")

# Add modal
modal = """
      <Modal isOpen={pendentesModalOpen} onClose={() => setPendentesModalOpen(false)} title="Produtos Pendentes de Vinculação" size="xl"
        footer={<><Button variant="ghost" onClick={() => setPendentesModalOpen(false)}>Fechar</Button><Button variant="primary" onClick={handleResolveAll} loading={resolvingPendencias}>Vincular tudo automaticamente ao padrão (IMPORTAÇÃO)</Button></>}>
        <div style={{ maxHeight: '60vh', overflowY: 'auto' }}>
          {pendentes.map(p => (
            <div key={p.id} style={{ border: '1px solid var(--border)', padding: '16px', borderRadius: '8px', marginBottom: '12px', background: 'var(--bg-light)' }}>
              <h4 style={{ margin: '0 0 12px 0', fontSize: '1rem', color: 'var(--text-main)' }}>{p.nome}</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', alignItems: 'flex-end' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-light)', display: 'block', marginBottom: '4px' }}>
                    Fornecedor original: <strong>{p.importacao_dados?.Fornecedor || 'N/A'}</strong>
                  </label>
                  <Select options={[{value:'',label:'Selecionar...'}, ...fornecedores.map(f=>({value:f.id,label:f.razao_social}))]} 
                          onChange={(e) => { if(e.target.value) handleResolveSingle(p.id, {fornecedor_id: e.target.value, familia_id: p.familia_id, unidade_medida_id: p.unidade_medida_id}); }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-light)', display: 'block', marginBottom: '4px' }}>
                    Unidade original: <strong>{p.importacao_dados?.['Unidade de Medida'] || 'N/A'}</strong>
                  </label>
                  <Select options={[{value:'',label:'Selecionar...'}, ...unidades.map(u=>({value:u.id,label:u.sigla}))]} 
                          onChange={(e) => { if(e.target.value) handleResolveSingle(p.id, {unidade_medida_id: e.target.value, fornecedor_id: p.fornecedor_id, familia_id: p.familia_id}); }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-light)', display: 'block', marginBottom: '4px' }}>
                    Família original: <strong>{p.importacao_dados?.Família || 'N/A'}</strong>
                  </label>
                  <Select options={[{value:'',label:'Selecionar...'}, ...familias.map(f=>({value:f.id,label:f.nome}))]} 
                          onChange={(e) => { if(e.target.value) handleResolveSingle(p.id, {familia_id: e.target.value, fornecedor_id: p.fornecedor_id, unidade_medida_id: p.unidade_medida_id}); }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </Modal>
"""
content = content.replace("      {/* Pagination wrapper if needed */}", modal + "      {/* Pagination wrapper if needed */}")

with open('frontend/src/pages/estoque/produtos/Produtos.jsx', 'w', encoding='utf-8') as f:
    f.write(content)
