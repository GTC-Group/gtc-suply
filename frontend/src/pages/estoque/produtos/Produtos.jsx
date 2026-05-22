import { useState, useEffect } from 'react';
import api from '@/services/api';
import { useToast } from '@/hooks/useToast';
import PageHeader from '@/components/PageHeader/PageHeader';
import Button from '@/components/Button/Button';
import Table from '@/components/Table/Table';
import Modal from '@/components/Modal/Modal';
import Input from '@/components/Input/Input';
import Select from '@/components/Select/Select';
import Badge from '@/components/Badge/Badge';
import PermissionGate from '@/components/PermissionGate/PermissionGate';
import Pagination from '@/components/Pagination/Pagination';

export default function Produtos() {
  const [produtos, setProdutos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filtroFornecedor, setFiltroFornecedor] = useState('');
  const [filtroAtivo, setFiltroAtivo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [fornecedores, setFornecedores] = useState([]);
  const [unidades, setUnidades] = useState([]);
  const [familias, setFamilias] = useState([]);
  const [newFamiliaModalOpen, setNewFamiliaModalOpen] = useState(false);
  const [newFamiliaNome, setNewFamiliaNome] = useState('');
  const [creatingFamilia, setCreatingFamilia] = useState(false);
  const [form, setForm] = useState({ 
    nome: '', descricao: '', codigo_interno: '', codigo_barras: '', 
    fornecedor_id: '', unidade_medida_id: '', familia_id: '',
    principio_ativo: '',
    estoque_minimo: '', estoque_maximo: '', ponto_pedido: '', 
    controla_lote: false, controla_validade: false 
  });
  const [saving, setSaving] = useState(false);
  const [pendentes, setPendentes] = useState([]);
  const [pendentesModalOpen, setPendentesModalOpen] = useState(false);
  const [resolvingPendencias, setResolvingPendencias] = useState(false);
  const toast = useToast();

  useEffect(() => { load(); loadSelects(); }, []);
  const loadPendentes = async () => {
    try {
      const res = await api.get('/estoque/produtos/pendentes/importacao');
      setPendentes(res.data);
    } catch (e) { console.error('Erro ao buscar pendentes', e); }
  };

  useEffect(() => { loadPendentes(); }, []);

  useEffect(() => { load(); }, [filtroFornecedor, filtroAtivo, page]);

  const load = async () => {
    setLoading(true);
    try {
      const params = { search: search || undefined, page, page_size: pageSize };
      if (filtroFornecedor) params.fornecedor_id = filtroFornecedor;
      if (filtroAtivo !== '') params.ativo = filtroAtivo === 'true';
      const res = await api.get('/estoque/produtos/', { params });
      setProdutos(res.data.items);
      setTotal(res.data.total);
    } catch { toast.error('Erro ao carregar produtos'); }
    finally { setLoading(false); }
  };

  const loadSelects = async () => {
    try {
      const [f, u, fam] = await Promise.all([
        api.get('/estoque/fornecedores/'), 
        api.get('/estoque/unidades-medida/'),
        api.get('/estoque/familias/')
      ]);
      setFornecedores(f.data);
      setUnidades(u.data);
      setFamilias(fam.data);
    } catch {}
  };


  const handleResolveSingle = async (pId, updates) => {
    try {
      await api.post(`/estoque/produtos/${pId}/resolver-pendencia`, updates);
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

  const openNew = () => { 
    setEditing(null); 
    setForm({ 
      nome: '', descricao: '', codigo_interno: '', codigo_barras: '', 
      fornecedor_id: '', unidade_medida_id: '', familia_id: '',
      principio_ativo: '',
      estoque_minimo: '', estoque_maximo: '', ponto_pedido: '', 
      controla_lote: false, controla_validade: false 
    }); 
    setModalOpen(true); 
  };

  const openEdit = (p) => { 
    setEditing(p); 
    setForm({ 
      nome: p.nome, descricao: p.descricao || '', codigo_interno: p.codigo_interno || '', 
      codigo_barras: p.codigo_barras || '', fornecedor_id: p.fornecedor_id || '', 
      unidade_medida_id: p.unidade_medida_id || '', familia_id: p.familia_id || '',
      principio_ativo: p.principio_ativo || '',
      estoque_minimo: p.estoque_minimo || '', estoque_maximo: p.estoque_maximo || '', 
      ponto_pedido: p.ponto_pedido || '', controla_lote: p.controla_lote, controla_validade: p.controla_validade 
    }); 
    setModalOpen(true); 
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const data = { 
      ...form, 
      fornecedor_id: form.fornecedor_id || null, 
      unidade_medida_id: form.unidade_medida_id || null, 
      familia_id: form.familia_id || null,
      estoque_minimo: form.estoque_minimo || null, 
      estoque_maximo: form.estoque_maximo || null, 
      ponto_pedido: form.ponto_pedido || null 
    };
    try {
      if (editing) { await api.put(`/estoque/produtos/${editing.id}/`, data); toast.success('Produto atualizado!'); }
      else { await api.post('/estoque/produtos/', data); toast.success('Produto criado!'); }
      setModalOpen(false); load();
    } catch (err) { toast.error(err.response?.data?.detail || 'Erro ao salvar'); }
    finally { setSaving(false); }
  };

  const handleCreateFamilia = async (e) => {
    e.preventDefault();
    if (!newFamiliaNome) return;
    setCreatingFamilia(true);
    try {
      const res = await api.post('/estoque/familias/', { nome: newFamiliaNome });
      setFamilias([...familias, res.data]);
      setForm({ ...form, familia_id: res.data.id });
      toast.success('Família criada!');
      setNewFamiliaModalOpen(false);
      setNewFamiliaNome('');
    } catch (err) {
      toast.error('Erro ao criar família');
    } finally {
      setCreatingFamilia(false);
    }
  };

  const toggleAtivo = async (p, e) => {
    e.stopPropagation();
    try {
      await api.put(`/estoque/produtos/${p.id}/`, { ativo: !p.ativo });
      toast.success(`Produto ${p.ativo ? 'desativado' : 'ativado'}!`);
      load();
    } catch {
      toast.error('Erro ao alterar status');
    }
  };

  const columns = [
    { key: 'nome', label: 'Produto' },
    { key: 'codigo_interno', label: 'Código', render: (r) => r.codigo_interno || '—' },
    { key: 'familia_nome', label: 'Família', render: (r) => r.familia_nome || '—' },
    { key: 'unidade_medida_sigla', label: 'Un.', render: (r) => r.unidade_medida_sigla || '—' },
    { key: 'fornecedor_nome', label: 'Fornecedor', render: (r) => r.fornecedor_nome || '—' },
    { key: 'saldo_total', label: 'Saldo Total', render: (r) => {
      const val = Number(r.saldo_total || 0);
      const pp = Number(r.ponto_pedido || 0);
      const variant = pp > 0 && val <= pp ? (val <= 0 ? 'danger' : 'warning') : 'success';
      return <Badge variant={variant}>{val}</Badge>;
    }},
    { key: 'ativo', label: 'Status', render: (r) => <Badge variant={r.ativo ? 'success' : 'default'}>{r.ativo ? 'Ativo' : 'Inativo'}</Badge> },
    { key: 'actions', label: '', width: '80px', render: (r) => (
      <div style={{ display: 'flex', gap: '4px' }}>
        <PermissionGate permission="estoque.produtos.editar">
          <Button variant="ghost" size="sm" onClick={(e) => toggleAtivo(r, e)} title={r.ativo ? "Desativar" : "Ativar"}>
            {r.ativo ? '🚫' : '✅'}
          </Button>
          <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); openEdit(r); }} title="Editar">✏️</Button>
        </PermissionGate>
      </div>
    )},
  ];

  return (
    <div>

      {pendentes.length > 0 && (
        <div style={{ background: '#ffeded', border: '1px solid #ffcccc', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ color: '#cc0000', fontWeight: '500' }}>
            ⚠️ Você possui {pendentes.length} produtos importados aguardando vinculação de Fornecedor/Família/Unidade.
          </div>
          <Button variant="danger" size="sm" onClick={() => setPendentesModalOpen(true)}>Resolver Pendências</Button>
        </div>
      )}
      <PageHeader title="Produtos" subtitle="Catálogo de produtos e insumos"
        actions={
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <Select id="f-forn" value={filtroFornecedor} onChange={e => { setFiltroFornecedor(e.target.value); setPage(1); }} options={fornecedores.map(f => ({ value: f.id, label: f.razao_social }))} placeholder="Fornecedor" />
            <Select id="f-ativo" value={filtroAtivo} onChange={e => { setFiltroAtivo(e.target.value); setPage(1); }} options={[{ value: 'true', label: 'Ativos' }, { value: 'false', label: 'Inativos' }]} placeholder="Status" />
            <Input id="search-prod" placeholder="Buscar..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} className="search-input-inline" />
            <PermissionGate permission="estoque.produtos.criar">
              <Button onClick={openNew}>+ Novo Produto</Button>
            </PermissionGate>
          </div>
        }
      />
      <Table columns={columns} data={produtos} loading={loading} onRowClick={openEdit} />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Produto' : 'Novo Produto'} size="lg"
        footer={<><Button variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button><Button onClick={handleSave} loading={saving}>{editing ? 'Salvar' : 'Criar'}</Button></>}>
        <form onSubmit={handleSave}>
          <Input id="prod-nome" label="Nome do produto *" value={form.nome} onChange={(e) => setForm({...form, nome: e.target.value})} required />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Input id="prod-cod" label="Código interno" value={form.codigo_interno} onChange={(e) => setForm({...form, codigo_interno: e.target.value})} />
            <Input id="prod-bar" label="Código de barras" value={form.codigo_barras} onChange={(e) => setForm({...form, codigo_barras: e.target.value})} />
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <Select id="prod-fam" label="Família" value={form.familia_id} onChange={(e) => setForm({...form, familia_id: e.target.value})} options={familias.map(f => ({ value: f.id, label: f.nome }))} />
              <button type="button" onClick={() => setNewFamiliaModalOpen(true)} style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', textAlign: 'left', fontSize: '0.8rem', marginTop: 4 }}>+ Cadastrar nova família</button>
            </div>
            <Input id="prod-princ" label="Princípio Ativo" value={form.principio_ativo} onChange={(e) => setForm({...form, principio_ativo: e.target.value})} />
            <div /> {/* Empty div to maintain grid alignment if needed */}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Select id="prod-forn" label="Fornecedor Principal" value={form.fornecedor_id} onChange={(e) => setForm({...form, fornecedor_id: e.target.value})} options={fornecedores.map(f => ({ value: f.id, label: f.razao_social }))} />
            <Select id="prod-un" label="Unidade de medida" value={form.unidade_medida_id} onChange={(e) => setForm({...form, unidade_medida_id: e.target.value})} options={unidades.map(u => ({ value: u.id, label: `${u.nome} (${u.sigla})` }))} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
            <Input id="prod-min" label="Estoque mínimo" type="number" value={form.estoque_minimo} onChange={(e) => setForm({...form, estoque_minimo: e.target.value})} />
            <Input id="prod-max" label="Estoque máximo" type="number" value={form.estoque_maximo} onChange={(e) => setForm({...form, estoque_maximo: e.target.value})} />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <Input id="prod-pp" label="Ponto de pedido" type="number" value={form.ponto_pedido} onChange={(e) => setForm({...form, ponto_pedido: e.target.value})} />
              {editing?.ponto_pedido_recomendado && (
                <div style={{ fontSize: '0.75rem', color: 'var(--primary)', marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>Rec: {editing.ponto_pedido_recomendado}</span>
                  <button type="button" onClick={() => setForm({...form, ponto_pedido: editing.ponto_pedido_recomendado})} style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline' }}>Aplicar</button>
                </div>
              )}
            </div>
          </div>
          <Input id="prod-desc" label="Descrição" value={form.descricao} onChange={(e) => setForm({...form, descricao: e.target.value})} />
        </form>
      </Modal>

      <Modal isOpen={newFamiliaModalOpen} onClose={() => setNewFamiliaModalOpen(false)} title="Nova Família" size="sm"
        footer={<><Button variant="ghost" onClick={() => setNewFamiliaModalOpen(false)}>Cancelar</Button><Button onClick={handleCreateFamilia} loading={creatingFamilia}>Criar</Button></>}>
        <form onSubmit={handleCreateFamilia}>
          <Input id="nf-nome" label="Nome da família" value={newFamiliaNome} onChange={e => setNewFamiliaNome(e.target.value)} required />
        </form>
      </Modal>
      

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
      {/* Pagination wrapper if needed */}
      <Pagination 
        total={total} 
        page={page} 
        pageSize={pageSize} 
        onPageChange={(p) => { setPage(p); load(); }} 
      />
    </div>
  );
}
