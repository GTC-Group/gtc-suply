import { useState, useEffect } from 'react';
import api from '@/services/api';
import { useToast } from '@/hooks/useToast';
import PageHeader from '@/components/PageHeader/PageHeader';
import Button from '@/components/Button/Button';
import Table from '@/components/Table/Table';
import Modal from '@/components/Modal/Modal';
import Input from '@/components/Input/Input';
import PermissionGate from '@/components/PermissionGate/PermissionGate';

export default function UnidadesMedida() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ nome: '', sigla: '' });
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/estoque/unidades-medida/');
      setItems(res.data);
    } catch {
      toast.error('Erro ao carregar unidades de medida');
    } finally {
      setLoading(false);
    }
  };

  const openNew = () => {
    setEditing(null);
    setForm({ nome: '', sigla: '' });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({ nome: item.nome, sigla: item.sigla });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/estoque/unidades-medida/${editing.id}/`, form);
        toast.success('Unidade atualizada!');
      } else {
        await api.post('/estoque/unidades-medida/', form);
        toast.success('Unidade criada!');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'nome', label: 'Nome' },
    { key: 'sigla', label: 'Sigla' },
    {
      key: 'criado_em', label: 'Criado em',
      render: (r) => new Date(r.criado_em).toLocaleDateString('pt-BR'),
    },
    {
      key: 'actions', label: '', width: '60px',
      render: (r) => (
        <PermissionGate permission="estoque.unidades.editar">
          <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); openEdit(r); }}>✏️</Button>
        </PermissionGate>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Unidades de Medida"
        subtitle="Gerencie as unidades utilizadas nos produtos"
        actions={
          <PermissionGate permission="estoque.unidades.criar">
            <Button onClick={openNew}>+ Nova Unidade</Button>
          </PermissionGate>
        }
      />

      <Table columns={columns} data={items} loading={loading} onRowClick={openEdit} />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar Unidade' : 'Nova Unidade'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} loading={saving}>{editing ? 'Salvar' : 'Criar'}</Button>
          </>
        }
      >
        <form onSubmit={handleSave}>
          <Input
            id="un-nome"
            label="Nome *"
            value={form.nome}
            onChange={(e) => setForm({ ...form, nome: e.target.value })}
            required
            placeholder="Ex: Unidade, Litro, Grama"
          />
          <Input
            id="un-sigla"
            label="Sigla *"
            value={form.sigla}
            onChange={(e) => setForm({ ...form, sigla: e.target.value })}
            required
            placeholder="Ex: un, L, g"
          />
        </form>
      </Modal>
    </div>
  );
}
