import { useState, useEffect } from 'react';
import { ativosService } from '@/services/ativosService';
import Button from '@/components/Button/Button';
import Input from '@/components/Input/Input';
import Table from '@/components/Table/Table';
import Modal from '@/components/Modal/Modal';
import { useToast } from '@/hooks/useToast';

export default function TiposAquisicao() {
  const [tipos, setTipos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTipo, setEditingTipo] = useState(null);
  const [nome, setNome] = useState('');
  const toast = useToast();

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await ativosService.getTiposAquisicao();
      setTipos(res.data);
    } catch (err) {
      toast.error('Erro ao carregar tipos de aquisição.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenModal = (tipo = null) => {
    setEditingTipo(tipo);
    setNome(tipo ? tipo.nome : '');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!nome.trim()) return;

    try {
      if (editingTipo) {
        await ativosService.updateTipoAquisicao(editingTipo.id, { nome });
        toast.success('Tipo atualizado com sucesso!');
      } else {
        await ativosService.createTipoAquisicao({ nome });
        toast.success('Tipo criado com sucesso!');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error('Erro ao salvar tipo.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Deseja realmente excluir este tipo de aquisição?')) return;
    try {
      await ativosService.deleteTipoAquisicao(id);
      toast.success('Tipo excluído!');
      loadData();
    } catch (err) {
      toast.error('Erro ao excluir tipo.');
    }
  };

  const columns = [
    { label: 'Nome do Tipo de Aquisição', key: 'nome' },
    { 
      label: 'Ações', 
      align: 'right',
      render: (row) => (
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <Button variant="outline" size="sm" onClick={() => handleOpenModal(row)}>Editar</Button>
          <Button variant="danger" size="sm" onClick={() => handleDelete(row.id)}>Excluir</Button>
        </div>
      )
    }
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
        <h2>Tipos de Aquisição</h2>
        <Button variant="primary" onClick={() => handleOpenModal()}>+ Novo Tipo</Button>
      </div>

      <Table columns={columns} data={tipos} loading={loading} />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTipo ? "Editar Tipo" : "Novo Tipo"}
      >
        <form onSubmit={handleSave}>
          <div className="ativos-form-grid">
            <Input
              label="Nome do Tipo de Aquisição"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
            />
          </div>
          <div className="ativos-form-actions">
            <Button variant="outline" onClick={() => setModalOpen(false)} type="button">Cancelar</Button>
            <Button variant="primary" type="submit">Salvar</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
