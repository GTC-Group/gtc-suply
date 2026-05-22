import { useState, useEffect } from 'react';
import api from '@/services/api';
import { useToast } from '@/hooks/useToast';
import PageHeader from '@/components/PageHeader/PageHeader';
import Button from '@/components/Button/Button';
import Modal from '@/components/Modal/Modal';
import Input from '@/components/Input/Input';
import Badge from '@/components/Badge/Badge';
import PermissionGate from '@/components/PermissionGate/PermissionGate';
import './Estoques.css';

export default function Estoques() {
  const [estoques, setEstoques] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ nome: '', descricao: '' });
  const [saving, setSaving] = useState(false);
  const [localidades, setLocalidades] = useState([]);
  const [locForm, setLocForm] = useState({ nome: '' });
  const [savingLoc, setSavingLoc] = useState(false);
  const toast = useToast();

  useEffect(() => { load(); }, []);

  const load = async () => {
    try { const res = await api.get('/estoque/estoques/'); setEstoques(res.data); }
    catch { toast.error('Erro ao carregar estoques'); }
    finally { setLoading(false); }
  };

  const loadLocalidades = async (estoqueId) => {
    try {
      const res = await api.get(`/estoque/estoques/${estoqueId}/localidades/`);
      setLocalidades(res.data);
    } catch {
      toast.error('Erro ao carregar localidades');
    }
  };

  const openEdit = (e) => {
    setEditing(e); 
    setForm({ nome: e.nome, descricao: e.descricao || '' });
    setLocalidades([]);
    setLocForm({ nome: '' });
    setModalOpen(true);
    loadLocalidades(e.id);
  };

  const handleSave = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      if (editing) { await api.put(`/estoque/estoques/${editing.id}/`, form); toast.success('Estoque atualizado!'); }
      else { await api.post('/estoque/estoques/', form); toast.success('Estoque criado!'); }
      setModalOpen(false); load();
    } catch (err) { toast.error(err.response?.data?.detail || 'Erro'); }
    finally { setSaving(false); }
  };

  const handleSaveLoc = async (e) => {
    e.preventDefault();
    if (!locForm.nome) return;
    setSavingLoc(true);
    try {
      await api.post(`/estoque/estoques/${editing.id}/localidades/`, locForm);
      toast.success('Localidade criada!');
      setLocForm({ nome: '' });
      loadLocalidades(editing.id);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erro ao criar localidade');
    } finally {
      setSavingLoc(false);
    }
  };

  const toggleAtivoLoc = async (loc) => {
    try {
      await api.put(`/estoque/estoques/${editing.id}/localidades/${loc.id}/`, { ativo: !loc.ativo });
      toast.success(`Localidade ${loc.ativo ? 'desativada' : 'ativada'}!`);
      loadLocalidades(editing.id);
    } catch {
      toast.error('Erro ao alterar status da localidade');
    }
  };

  return (
    <div>
      <PageHeader title="Estoques Físicos" subtitle="Locais de armazenamento"
        actions={<PermissionGate permission="estoque.estoques.criar"><Button onClick={() => { setEditing(null); setForm({ nome: '', descricao: '' }); setModalOpen(true); }}>+ Novo Estoque</Button></PermissionGate>} />

      <div className="estoques-grid">
        {loading ? [1,2,3].map(i => <div key={i} className="glass-card-solid skeleton" style={{ height: 120 }} />) :
          estoques.map((e) => (
            <div key={e.id} className="estoque-card glass-card-solid animate-fadeInUp" onClick={() => openEdit(e)}>
              <div className="estoque-card-icon">🏢</div>
              <div className="estoque-card-info">
                <h4>{e.nome}</h4>
                <p className="text-sm text-muted">{e.descricao || 'Sem descrição'}</p>
              </div>
              <Badge variant={e.ativo ? 'success' : 'default'}>{e.ativo ? 'Ativo' : 'Inativo'}</Badge>
            </div>
          ))
        }
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Estoque' : 'Novo Estoque'}
        footer={<><Button variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button><Button onClick={handleSave} loading={saving}>{editing ? 'Salvar' : 'Criar'}</Button></>}>
        <form onSubmit={handleSave} id="estoque-form">
          <Input id="est-nome" label="Nome *" value={form.nome} onChange={(e) => setForm({...form, nome: e.target.value})} required />
          <Input id="est-desc" label="Descrição" value={form.descricao} onChange={(e) => setForm({...form, descricao: e.target.value})} />
        </form>

        {editing && (
          <div className="estoque-localidades-section">
            <hr style={{ margin: '24px 0', borderColor: 'var(--color-border)' }} />
            <h4 style={{ marginBottom: 16 }}>Localidades do Estoque</h4>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <div style={{ flex: 1 }}>
                <Input id="loc-nome" placeholder="Nome da localidade (ex: Prateleira A)" value={locForm.nome} onChange={e => setLocForm({ nome: e.target.value })} onKeyDown={e => e.key === 'Enter' && handleSaveLoc(e)} />
              </div>
              <PermissionGate permission="estoque.localidades.criar">
                <Button onClick={handleSaveLoc} loading={savingLoc}>Adicionar</Button>
              </PermissionGate>
            </div>
            
            <div className="localidades-list">
              {localidades.length === 0 ? (
                <p className="text-muted text-sm text-center">Nenhuma localidade cadastrada.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {localidades.map(loc => (
                    <div key={loc.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: 'var(--color-background-soft)', borderRadius: 'var(--radius-md)' }}>
                      <span style={{ fontWeight: 500, color: loc.ativo ? 'var(--color-text-primary)' : 'var(--color-text-muted)' }}>{loc.nome}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <Badge variant={loc.ativo ? 'success' : 'default'}>{loc.ativo ? 'Ativa' : 'Inativa'}</Badge>
                        <PermissionGate permission="estoque.localidades.desativar">
                          <Button variant="ghost" size="sm" onClick={() => toggleAtivoLoc(loc)} title={loc.ativo ? "Desativar" : "Ativar"}>
                            {loc.ativo ? '🚫' : '✅'}
                          </Button>
                        </PermissionGate>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
