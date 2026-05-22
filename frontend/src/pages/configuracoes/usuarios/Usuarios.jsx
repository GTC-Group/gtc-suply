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

export default function Usuarios() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [grupos, setGrupos] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ nome: '', email: '', senha: '', grupo_acesso_id: '' });
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => { load(); loadGrupos(); }, []);
  const load = async () => { try { const r = await api.get('/users/'); setUsers(r.data.items); } catch {} finally { setLoading(false); } };
  const loadGrupos = async () => { try { const r = await api.get('/access-groups/'); setGrupos(r.data.items); } catch {} };

  const handleSave = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const data = { ...form, grupo_acesso_id: form.grupo_acesso_id || null };
      if (editing) { await api.put(`/users/${editing.id}/`, { nome: data.nome, grupo_acesso_id: data.grupo_acesso_id }); }
      else { await api.post('/users/', data); }
      toast.success(editing ? 'Atualizado!' : 'Usuário criado!');
      setModalOpen(false); load();
    } catch (err) { toast.error(err.response?.data?.detail || 'Erro'); }
    finally { setSaving(false); }
  };

  const toggleStatus = async (user) => {
    try { await api.patch(`/users/${user.id}/status`, { ativo: !user.ativo }); toast.success('Status alterado!'); load(); }
    catch (err) { toast.error(err.response?.data?.detail || 'Erro'); }
  };

  const columns = [
    { key: 'nome', label: 'Nome' },
    { key: 'email', label: 'E-mail' },
    { key: 'grupo_acesso_nome', label: 'Grupo', render: r => r.grupo_acesso_nome || '—' },
    { key: 'role', label: 'Role', render: r => <Badge variant="primary">{r.role}</Badge> },
    { key: 'ativo', label: 'Status', render: r => <Badge variant={r.ativo ? 'success' : 'default'}>{r.ativo ? 'Ativo' : 'Inativo'}</Badge> },
    { key: 'actions', label: '', render: r => (
      <div style={{display:'flex',gap:4}}>
        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setEditing(r); setForm({nome:r.nome,email:r.email,senha:'',grupo_acesso_id:r.grupo_acesso_id||''}); setModalOpen(true); }}>✏️</Button>
        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); toggleStatus(r); }}>{r.ativo ? '🚫' : '✅'}</Button>
      </div>
    )},
  ];

  return (
    <div>
      <PageHeader title="Usuários" subtitle="Gestão de usuários da clínica"
        actions={<Button onClick={() => { setEditing(null); setForm({nome:'',email:'',senha:'',grupo_acesso_id:''}); setModalOpen(true); }}>+ Novo Usuário</Button>} />
      <Table columns={columns} data={users} loading={loading} />
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Usuário' : 'Novo Usuário'}
        footer={<><Button variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button><Button onClick={handleSave} loading={saving}>Salvar</Button></>}>
        <form onSubmit={handleSave}>
          <Input id="u-nome" label="Nome *" value={form.nome} onChange={e => setForm({...form, nome: e.target.value})} required />
          {!editing && <Input id="u-email" label="E-mail *" type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} required />}
          {!editing && <Input id="u-senha" label="Senha inicial *" type="password" value={form.senha} onChange={e => setForm({...form, senha: e.target.value})} required />}
          <Select id="u-grupo" label="Grupo de Acesso" value={form.grupo_acesso_id} onChange={e => setForm({...form, grupo_acesso_id: e.target.value})} options={grupos.map(g => ({value: g.id, label: g.nome}))} />
        </form>
      </Modal>
    </div>
  );
}
