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
import StatsCard from '@/components/StatsCard/StatsCard';

export default function MasterPainel() {
  const [tenants, setTenants] = useState([]);
  const [metrics, setMetrics] = useState({});
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState(null);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [masterPw, setMasterPw] = useState('');
  const [form, setForm] = useState({ nome: '', slug: '', plano: 'free' });
  const [adminForm, setAdminForm] = useState({ nome: '', email: '', senha: '' });
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importTenant, setImportTenant] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const [t, m] = await Promise.all([api.get('/master/tenants'), api.get('/master/metrics')]);
      setTenants(t.data.items); setMetrics(m.data);
    } catch { toast.error('Erro ao carregar dados'); }
    finally { setLoading(false); }
  };

  const handleCreateTenant = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await api.post('/master/tenants', form); toast.success('Tenant criado!'); setModalOpen(false); load(); }
    catch (err) { toast.error(err.response?.data?.detail || 'Erro'); }
    finally { setSaving(false); }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await api.post(`/master/tenants/${selectedTenant.id}/admin`, adminForm); toast.success('Admin criado!'); setAdminModalOpen(false); }
    catch (err) { toast.error(err.response?.data?.detail || 'Erro'); }
    finally { setSaving(false); }
  };

  const toggleTenant = async (e) => {
    e.preventDefault();
    if (!masterPw) { toast.error('Senha master obrigatória'); return; }
    setSaving(true);
    try { 
      await api.put(`/master/tenants/${selectedTenant.id}`, { ativo: !selectedTenant.ativo, master_password: masterPw }); 
      toast.success('Status atualizado!'); 
      setPwModalOpen(false);
      setMasterPw('');
      load(); 
    }
    catch (err) { toast.error(err.response?.data?.detail || 'Erro ao alterar status'); }
    finally { setSaving(false); }
  };

  const handleImport = async (e) => {
    e.preventDefault();
    if (!importTenant || !importFile) { toast.error('Selecione o tenant e o arquivo'); return; }
    setSaving(true);
    const formData = new FormData();
    formData.append('file', importFile);
    try {
      const res = await api.post(`/master/importacao/${importTenant}/produtos`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success(res.data.message || 'Importação concluída');
      setImportModalOpen(false);
      setImportFile(null);
      setImportTenant('');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erro na importação');
    } finally { setSaving(false); }
  };

  const columns = [
    { key: 'nome', label: 'Nome' },
    { key: 'slug', label: 'Slug' },
    { key: 'plano', label: 'Plano', render: r => <Badge variant="primary">{r.plano}</Badge> },
    { key: 'ativo', label: 'Status', render: r => <Badge variant={r.ativo ? 'success' : 'danger'}>{r.ativo ? 'Ativo' : 'Inativo'}</Badge> },
    { key: 'criado_em', label: 'Criado', render: r => new Date(r.criado_em).toLocaleDateString('pt-BR') },
    { key: 'actions', label: '', render: r => (
      <div style={{display:'flex',gap:4}}>
        <Button variant="ghost" size="sm" onClick={e => { e.stopPropagation(); setSelectedTenant(r); setMasterPw(''); setPwModalOpen(true); }}>{r.ativo ? '🚫' : '✅'}</Button>
        <Button variant="ghost" size="sm" onClick={e => { e.stopPropagation(); setSelectedTenant(r); setAdminForm({nome:'',email:'',senha:''}); setAdminModalOpen(true); }}>👤+</Button>
      </div>
    )},
  ];

  return (
    <div>
      <PageHeader title="Painel Master" subtitle="Gestão global de tenants"
        actions={
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button variant="secondary" onClick={() => setImportModalOpen(true)}>📥 Importar Produtos</Button>
            <Button onClick={() => { setForm({nome:'',slug:'',plano:'free'}); setModalOpen(true); }}>+ Novo Tenant</Button>
          </div>
        } />

      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:20, marginBottom:32 }}>
        <StatsCard icon="🏢" label="Total de Tenants" value={metrics.total_tenants||0} />
        <StatsCard icon="✅" label="Tenants Ativos" value={metrics.active_tenants||0} variant="success" />
        <StatsCard icon="👥" label="Total de Usuários" value={metrics.total_users||0} variant="info" />
      </div>

      <Table columns={columns} data={tenants} loading={loading} />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Novo Tenant"
        footer={<><Button variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button><Button onClick={handleCreateTenant} loading={saving}>Criar</Button></>}>
        <Input id="t-nome" label="Nome da clínica *" value={form.nome} onChange={e => setForm({...form, nome: e.target.value})} required />
        <Input id="t-slug" label="Slug (URL) *" value={form.slug} onChange={e => setForm({...form, slug: e.target.value})} required />
        <Select id="t-plano" label="Plano" value={form.plano} onChange={e => setForm({...form, plano: e.target.value})}
          options={[{value:'free',label:'Free'},{value:'basic',label:'Basic'},{value:'pro',label:'Pro'}]} />
      </Modal>

      <Modal isOpen={adminModalOpen} onClose={() => setAdminModalOpen(false)} title={`Criar Admin — ${selectedTenant?.nome}`}
        footer={<><Button variant="ghost" onClick={() => setAdminModalOpen(false)}>Cancelar</Button><Button onClick={handleCreateAdmin} loading={saving}>Criar Admin</Button></>}>
        <Input id="a-nome" label="Nome *" value={adminForm.nome} onChange={e => setAdminForm({...adminForm, nome: e.target.value})} required />
        <Input id="a-email" label="E-mail *" type="email" value={adminForm.email} onChange={e => setAdminForm({...adminForm, email: e.target.value})} required />
        <Input id="a-senha" label="Senha *" type="password" value={adminForm.senha} onChange={e => setAdminForm({...adminForm, senha: e.target.value})} required />
      </Modal>

      <Modal isOpen={pwModalOpen} onClose={() => setPwModalOpen(false)} title={`Confirmar Ação — ${selectedTenant?.nome}`}
        footer={<><Button variant="ghost" onClick={() => setPwModalOpen(false)}>Cancelar</Button><Button variant={selectedTenant?.ativo ? "danger" : "success"} onClick={toggleTenant} loading={saving}>{selectedTenant?.ativo ? "Desativar" : "Ativar"}</Button></>}>
        <p style={{ marginBottom: 16 }}>
          Você está prestes a <strong>{selectedTenant?.ativo ? 'desativar' : 'ativar'}</strong> o tenant {selectedTenant?.nome}.<br />
          Para continuar, digite sua senha Master:
        </p>
        <form onSubmit={toggleTenant}>
          <Input id="pw-master" label="Senha Master *" type="password" value={masterPw} onChange={e => setMasterPw(e.target.value)} required autoFocus />
        </form>
      </Modal>

      <Modal isOpen={importModalOpen} onClose={() => setImportModalOpen(false)} title="Importar Produtos"
        footer={
          <>
            <Button variant="ghost" onClick={() => setImportModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleImport} loading={saving}>Importar</Button>
          </>
        }>
        <div style={{ marginBottom: '16px' }}>
          <a href="/modelo_importacao_produtos.xlsx" download style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 'bold' }}>
            ⬇️ Baixar Planilha Modelo
          </a>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: '4px' }}>
            Baixe o modelo, preencha os dados e faça o upload abaixo.
          </p>
        </div>
        <Select id="import-tenant" label="Selecionar Tenant" value={importTenant} onChange={e => setImportTenant(e.target.value)}
          options={[{value: '', label: 'Selecione...'}, ...tenants.map(t => ({value: t.id, label: t.nome}))]} />
        <div style={{ marginTop: '16px' }}>
          <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '8px' }}>Arquivo (.xlsx)</label>
          <input type="file" accept=".xlsx" onChange={e => setImportFile(e.target.files[0])} style={{ width: '100%', color: 'var(--text-main)' }} />
        </div>
      </Modal>
    </div>
  );
}
