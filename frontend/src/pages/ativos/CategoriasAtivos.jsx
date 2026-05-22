import { useState, useEffect } from 'react';
import { ativosService } from '@/services/ativosService';
import Button from '@/components/Button/Button';
import Input from '@/components/Input/Input';
import Table from '@/components/Table/Table';
import Modal from '@/components/Modal/Modal';
import { useToast } from '@/hooks/useToast';

export default function CategoriasAtivos() {
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [nome, setNome] = useState('');
  const toast = useToast();

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await ativosService.getCategorias();
      setCategorias(res.data);
    } catch (err) {
      toast.error('Erro ao carregar categorias.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenModal = (cat = null) => {
    setEditingCat(cat);
    setNome(cat ? cat.nome : '');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!nome.trim()) return;

    try {
      if (editingCat) {
        await ativosService.updateCategoria(editingCat.id, { nome });
        toast.success('Categoria atualizada com sucesso!');
      } else {
        await ativosService.createCategoria({ nome });
        toast.success('Categoria criada com sucesso!');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error('Erro ao salvar categoria.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Deseja realmente excluir esta categoria?')) return;
    try {
      await ativosService.deleteCategoria(id);
      toast.success('Categoria excluída!');
      loadData();
    } catch (err) {
      toast.error('Erro ao excluir categoria.');
    }
  };

  const columns = [
    { label: 'Nome da Categoria', key: 'nome' },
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
        <h2>Categorias de Ativos</h2>
        <Button variant="primary" onClick={() => handleOpenModal()}>+ Nova Categoria</Button>
      </div>

      <Table columns={columns} data={categorias} loading={loading} />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCat ? "Editar Categoria" : "Nova Categoria"}
      >
        <form onSubmit={handleSave}>
          <div className="ativos-form-grid">
            <Input
              label="Nome da Categoria"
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
