import { useState, useEffect } from 'react';
import api from '@/services/api';
import { useToast } from '@/hooks/useToast';
import PageHeader from '@/components/PageHeader/PageHeader';
import Button from '@/components/Button/Button';
import Table from '@/components/Table/Table';
import Modal from '@/components/Modal/Modal';
import Input from '@/components/Input/Input';
import Badge from '@/components/Badge/Badge';
import PermissionGate from '@/components/PermissionGate/PermissionGate';

export default function Fornecedores() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ razao_social: '', nome_fantasia: '', cnpj: '', contato: '', email: '' });
  const [saving, setSaving] = useState(false);
  const [buscandoCnpj, setBuscandoCnpj] = useState(false);
  const [search, setSearch] = useState('');
  const toast = useToast();

  useEffect(() => { load(); }, []);
  const load = async () => { 
    setLoading(true);
    try { 
      const r = await api.get('/estoque/fornecedores/', { params: { search } }); 
      setItems(r.data); 
    } catch {} finally { setLoading(false); } 
  };

  const handleSave = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      if (editing) await api.put(`/estoque/fornecedores/${editing.id}/`, form);
      else await api.post('/estoque/fornecedores/', form);
      toast.success(editing ? 'Atualizado!' : 'Criado!');
      setModalOpen(false); load();
    } catch (err) { toast.error(err.response?.data?.detail || 'Erro'); }
    finally { setSaving(false); }
  };

  const buscarCnpj = async () => {
    const cleanCnpj = form.cnpj.replace(/\D/g, '');
    if (cleanCnpj.length !== 14) return toast.error('CNPJ inválido (deve ter 14 dígitos)');
    
    setBuscandoCnpj(true);
    try {
      const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cleanCnpj}`);
      if (!res.ok) throw new Error('CNPJ não encontrado ou erro na API');
      const data = await res.json();
      setForm(prev => ({
        ...prev,
        razao_social: data.razao_social || prev.razao_social,
        nome_fantasia: data.nome_fantasia || prev.nome_fantasia,
        email: data.email || prev.email,
        contato: data.ddd_telefone_1 || prev.contato,
      }));
      toast.success('Dados preenchidos!');
    } catch (err) {
      toast.error(err.message || 'Erro ao buscar CNPJ');
    } finally {
      setBuscandoCnpj(false);
    }
  };

  const columns = [
    { key: 'razao_social', label: 'Razão Social' },
    { key: 'nome_fantasia', label: 'Nome Fantasia', render: r => r.nome_fantasia || '—' },
    { key: 'cnpj', label: 'CNPJ', render: r => r.cnpj || '—' },
    { key: 'contato', label: 'Contato', render: r => r.contato || '—' },
    { key: 'ativo', label: 'Status', render: r => <Badge variant={r.ativo ? 'success' : 'default'}>{r.ativo ? 'Ativo' : 'Inativo'}</Badge> },
  ];

  const openNew = () => { setEditing(null); setForm({ razao_social:'', nome_fantasia:'', cnpj:'', contato:'', email:'' }); setModalOpen(true); };
  const openEdit = (r) => { setEditing(r); setForm({ razao_social: r.razao_social, nome_fantasia: r.nome_fantasia||'', cnpj: r.cnpj||'', contato: r.contato||'', email: r.email||'' }); setModalOpen(true); };

  return (
    <div>
      <PageHeader title="Fornecedores" subtitle="Gestão de fornecedores" actions={
        <PermissionGate permission="estoque.fornecedores.criar"><Button onClick={openNew}>+ Novo</Button></PermissionGate>
      } />
      <div className="filter-bar" style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', alignItems: 'center' }}>
        <div style={{ flex: 1 }}>
          <Input 
            placeholder="Buscar por Razão Social, Nome Fantasia ou CNPJ..." 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
            onKeyDown={e => e.key === 'Enter' && load()}
          />
        </div>
        <Button variant="secondary" onClick={load}>Buscar</Button>
      </div>
      <Table columns={columns} data={items} loading={loading} onRowClick={openEdit} />
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Fornecedor' : 'Novo Fornecedor'}
        footer={<><Button variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button><Button onClick={handleSave} loading={saving}>Salvar</Button></>}>
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <Input id="f-cnpj" label="CNPJ" value={form.cnpj} onChange={e => setForm({...form, cnpj: e.target.value})} />
            </div>
            <Button type="button" onClick={buscarCnpj} loading={buscandoCnpj} variant="secondary" style={{ marginBottom: '4px' }}>Buscar</Button>
          </div>
          <Input id="f-rs" label="Razão Social *" value={form.razao_social} onChange={e => setForm({...form, razao_social: e.target.value})} required />
          <Input id="f-nf" label="Nome Fantasia" value={form.nome_fantasia} onChange={e => setForm({...form, nome_fantasia: e.target.value})} />
          <Input id="f-c" label="Contato" value={form.contato} onChange={e => setForm({...form, contato: e.target.value})} />
          <Input id="f-e" label="E-mail" value={form.email} onChange={e => setForm({...form, email: e.target.value})} />
        </form>
      </Modal>
    </div>
  );
}
