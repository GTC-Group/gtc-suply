import { useState, useEffect } from 'react';
import api from '@/services/api';
import { useToast } from '@/hooks/useToast';
import PageHeader from '@/components/PageHeader/PageHeader';
import Button from '@/components/Button/Button';
import Modal from '@/components/Modal/Modal';
import Input from '@/components/Input/Input';
import './GruposAcesso.css';

export default function GruposAcesso() {
  const [grupos, setGrupos] = useState([]);
  const [permTree, setPermTree] = useState({});
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ nome: '', descricao: '', permissoes: [] });
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => { load(); loadPerms(); }, []);
  const load = async () => { try { const r = await api.get('/access-groups/'); setGrupos(r.data.items); } catch {} finally { setLoading(false); } };
  const loadPerms = async () => { try { const r = await api.get('/access-groups/permissions-tree'); setPermTree(r.data.modules); } catch {} };

  const togglePerm = (perm) => {
    setForm(f => ({
      ...f,
      permissoes: f.permissoes.includes(perm) ? f.permissoes.filter(p => p !== perm) : [...f.permissoes, perm]
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      if (editing) await api.put(`/access-groups/${editing.id}/`, form);
      else await api.post('/access-groups/', form);
      toast.success(editing ? 'Grupo atualizado!' : 'Grupo criado!');
      setModalOpen(false); load();
    } catch (err) { toast.error(err.response?.data?.detail || 'Erro'); }
    finally { setSaving(false); }
  };

  return (
    <div>
      <PageHeader title="Grupos de Acesso" subtitle="Defina permissões por grupo"
        actions={<Button onClick={() => { setEditing(null); setForm({nome:'',descricao:'',permissoes:[]}); setModalOpen(true); }}>+ Novo Grupo</Button>} />

      <div className="grupos-grid">
        {loading ? [1,2].map(i => <div key={i} className="skeleton glass-card-solid" style={{height:120}} />) :
          grupos.map(g => (
            <div key={g.id} className="grupo-card glass-card-solid animate-fadeInUp" onClick={() => { setEditing(g); setForm({nome:g.nome,descricao:g.descricao||'',permissoes:g.permissoes||[]}); setModalOpen(true); }}>
              <div className="grupo-card-header">
                <h4>{g.nome}</h4>
                <span className="text-xs text-muted">{(g.permissoes||[]).length} permissões</span>
              </div>
              {g.descricao && <p className="text-sm text-muted">{g.descricao}</p>}
            </div>
          ))
        }
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Grupo' : 'Novo Grupo'} size="lg"
        footer={<><Button variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button><Button onClick={handleSave} loading={saving}>Salvar</Button></>}>
        <form onSubmit={handleSave}>
          <Input id="g-nome" label="Nome do grupo *" value={form.nome} onChange={e => setForm({...form, nome: e.target.value})} required />
          <Input id="g-desc" label="Descrição" value={form.descricao} onChange={e => setForm({...form, descricao: e.target.value})} />

          <h4 style={{margin:'20px 0 12px'}}>Permissões</h4>
          {Object.entries(permTree).map(([key, mod]) => (
            <div key={key} className="perm-module">
              <h5 className="perm-module-title">{mod.label}</h5>
              <div className="perm-grid">
                {Object.entries(mod.permissions).map(([perm, label]) => (
                  <label key={perm} className="perm-toggle">
                    <input type="checkbox" checked={form.permissoes.includes(perm)} onChange={() => togglePerm(perm)} />
                    <span className="perm-toggle-slider" />
                    <span className="perm-toggle-label">{label}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </form>
      </Modal>
    </div>
  );
}
