import { useState, useEffect, useMemo } from 'react';
import { ativosService } from '@/services/ativosService';
import Button from '@/components/Button/Button';
import Input from '@/components/Input/Input';
import Table from '@/components/Table/Table';
import Modal from '@/components/Modal/Modal';
import Select from '@/components/Select/Select';
import { useToast } from '@/hooks/useToast';
import { format } from 'date-fns';

export default function GestaoAtivos() {
  const [ativos, setAtivos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [tipos, setTipos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAtivo, setEditingAtivo] = useState(null);
  
  // Form state
  const [formData, setFormData] = useState({
    numero_patrimonio: '',
    nome: '',
    tipo_aquisicao_id: '',
    categoria_id: '',
    marca: '',
    modelo: '',
    numero_serie: '',
    descricao: '',
    data_aquisicao: '',
    acessorios: '',
    status: 'Disponível',
    localizacao: '',
    dias_fiscalizacao: 0,
    data_ultima_preventiva: ''
  });
  const [notaFiscalFile, setNotaFiscalFile] = useState(null);

  const toast = useToast();

  const loadData = async () => {
    try {
      setLoading(true);
      const [ativosRes, catRes, tiposRes] = await Promise.all([
        ativosService.getAtivos(),
        ativosService.getCategorias(),
        ativosService.getTiposAquisicao()
      ]);
      setAtivos(ativosRes.data);
      setCategorias(catRes.data);
      setTipos(tiposRes.data);
    } catch (err) {
      toast.error('Erro ao carregar dados dos ativos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const marcasSugeridas = useMemo(() => {
    const marcas = ativos.map(a => a.marca).filter(Boolean);
    return [...new Set(marcas)]; // Unique values
  }, [ativos]);

  const handleOpenModal = (ativo = null) => {
    setEditingAtivo(ativo);
    if (ativo) {
      setFormData({
        numero_patrimonio: ativo.numero_patrimonio || '',
        nome: ativo.nome || '',
        tipo_aquisicao_id: ativo.tipo_aquisicao_id || '',
        categoria_id: ativo.categoria_id || '',
        marca: ativo.marca || '',
        modelo: ativo.modelo || '',
        numero_serie: ativo.numero_serie || '',
        descricao: ativo.descricao || '',
        data_aquisicao: ativo.data_aquisicao || '',
        acessorios: ativo.acessorios || '',
        status: ativo.status || 'Disponível',
        localizacao: ativo.localizacao || '',
        dias_fiscalizacao: ativo.dias_fiscalizacao || 0,
        data_ultima_preventiva: ativo.data_ultima_preventiva || ''
      });
    } else {
      setFormData({
        numero_patrimonio: '',
        nome: '',
        tipo_aquisicao_id: '',
        categoria_id: '',
        marca: '',
        modelo: '',
        numero_serie: '',
        descricao: '',
        data_aquisicao: '',
        acessorios: '',
        status: 'Disponível',
        localizacao: '',
        dias_fiscalizacao: 0,
        data_ultima_preventiva: format(new Date(), 'yyyy-MM-dd')
      });
    }
    setNotaFiscalFile(null);
    setModalOpen(true);
  };

  const handleInputChange = (e) => {
    const { id, value } = e.target;
    setFormData(prev => ({ ...prev, [id]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        tipo_aquisicao_id: formData.tipo_aquisicao_id || null,
        categoria_id: formData.categoria_id || null,
        data_aquisicao: formData.data_aquisicao || null,
        data_ultima_preventiva: formData.data_ultima_preventiva || null,
        dias_fiscalizacao: parseInt(formData.dias_fiscalizacao) || 0
      };

      let savedAtivo;
      if (editingAtivo) {
        const res = await ativosService.updateAtivo(editingAtivo.id, payload);
        savedAtivo = res.data;
        toast.success('Ativo atualizado com sucesso!');
      } else {
        const res = await ativosService.createAtivo(payload);
        savedAtivo = res.data;
        toast.success('Ativo criado com sucesso!');
      }

      if (notaFiscalFile && savedAtivo.id) {
        await ativosService.uploadNotaFiscal(savedAtivo.id, notaFiscalFile);
        toast.success('Nota Fiscal anexada com sucesso!');
      }

      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erro ao salvar ativo.');
    }
  };

  const columns = [
    { label: 'Patrimônio', key: 'numero_patrimonio' },
    { label: 'Nome', key: 'nome' },
    { 
      label: 'Categoria', 
      render: (row) => categorias.find(c => c.id === row.categoria_id)?.nome || '-' 
    },
    { label: 'Marca', key: 'marca' },
    { 
      label: 'Status', 
      render: (row) => <span style={{ fontWeight: 'bold' }}>{row.status}</span> 
    },
    { label: 'Localização', key: 'localizacao' },
    { 
      label: 'NF', 
      render: (row) => row.nota_fiscal_url ? (
        <a href={`http://localhost:8000${row.nota_fiscal_url}`} target="_blank" rel="noopener noreferrer">Ver NF</a>
      ) : '-' 
    },
    { 
      label: 'Ações', 
      align: 'right',
      render: (row) => (
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <Button variant="outline" size="sm" onClick={() => handleOpenModal(row)}>Editar</Button>
        </div>
      )
    }
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
        <h2>Gestão de Ativos</h2>
        <Button variant="primary" onClick={() => handleOpenModal()}>+ Novo Ativo</Button>
      </div>

      <Table columns={columns} data={ativos} loading={loading} />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingAtivo ? "Editar Ativo" : "Novo Ativo"}
        size="lg"
      >
        <form onSubmit={handleSave}>
          <div className="ativos-form-section">
            <p className="ativos-section-label">Dados Principais</p>
            <div className="ativos-form-grid cols-2">
              <Input
                id="nome"
                label="Nome do Item *"
                value={formData.nome}
                onChange={handleInputChange}
                required
              />
              <Input
                id="numero_patrimonio"
                label="Número do Patrimônio *"
                value={formData.numero_patrimonio}
                onChange={handleInputChange}
                required
              />
              <Select
                id="categoria_id"
                label="Categoria"
                value={formData.categoria_id}
                onChange={handleInputChange}
                options={categorias.map(c => ({ value: c.id, label: c.nome }))}
              />
              <Select
                id="tipo_aquisicao_id"
                label="Tipo de Aquisição"
                value={formData.tipo_aquisicao_id}
                onChange={handleInputChange}
                options={tipos.map(t => ({ value: t.id, label: t.nome }))}
              />
            </div>

            <p className="ativos-section-label">Especificações Técnicas</p>
            <div className="ativos-form-grid cols-3">
              <div style={{ position: 'relative' }}>
                <Input id="marca" label="Marca" list="marcas-list" value={formData.marca} onChange={handleInputChange} />
                <datalist id="marcas-list">
                  {marcasSugeridas.map((m, idx) => <option key={idx} value={m} />)}
                </datalist>
              </div>
              <Input id="modelo" label="Modelo" value={formData.modelo} onChange={handleInputChange} />
              <Input id="numero_serie" label="Número de Série" value={formData.numero_serie} onChange={handleInputChange} />
            </div>

            <p className="ativos-section-label">Controle e Status</p>
            <div className="ativos-form-grid cols-2">
              <Select
                id="status"
                label="Status *"
                value={formData.status}
                onChange={handleInputChange}
                options={[
                  { value: 'Disponível', label: 'Disponível' },
                  { value: 'Em uso', label: 'Em uso' },
                  { value: 'Em Manutenção', label: 'Em Manutenção' },
                  { value: 'Descartado', label: 'Descartado' }
                ]}
              />
              <Input id="localizacao" label="Localização / Atrib. (Usuário ou Setor)" value={formData.localizacao} onChange={handleInputChange} />
            </div>
            
            <div className="ativos-form-grid cols-3">
              <Input id="data_aquisicao" label="Data de Aquisição" type="date" value={formData.data_aquisicao} onChange={handleInputChange} />
              <Input id="dias_fiscalizacao" label="Ciclo Preventiva (dias)" type="number" min="0" value={formData.dias_fiscalizacao} onChange={handleInputChange} />
              <Input id="data_ultima_preventiva" label="Última Preventiva" type="date" value={formData.data_ultima_preventiva} onChange={handleInputChange} />
            </div>

            <p className="ativos-section-label">Detalhes Adicionais</p>
            <div className="ativos-form-grid cols-2">
              <div className="input-wrapper">
                <label className="input-label" style={{ position: 'static', transform: 'none', marginBottom: '8px', display: 'block', fontSize: 'var(--text-xs)' }}>Descrição do Ativo</label>
                <textarea id="descricao" className="input-field" style={{ height: '60px', resize: 'vertical' }} value={formData.descricao} onChange={handleInputChange} />
              </div>
              <div className="input-wrapper">
                <label className="input-label" style={{ position: 'static', transform: 'none', marginBottom: '8px', display: 'block', fontSize: 'var(--text-xs)' }}>Acessórios Inclusos</label>
                <textarea id="acessorios" className="input-field" style={{ height: '60px', resize: 'vertical' }} value={formData.acessorios} onChange={handleInputChange} />
              </div>
            </div>

            <div className="ativos-form-grid cols-1">
              <div className="input-wrapper">
                <label className="input-label" style={{ position: 'static', transform: 'none', marginBottom: '8px', display: 'block', fontSize: 'var(--text-xs)' }}>Nota Fiscal (Upload)</label>
                <input type="file" className="input-field glass-input" onChange={(e) => setNotaFiscalFile(e.target.files[0])} style={{ padding: '8px 16px', height: 'auto' }} />
                {editingAtivo?.nota_fiscal_url && (
                  <p style={{ fontSize: '12px', marginTop: '4px' }}>
                    Anexo atual: <a href={`http://localhost:8000${editingAtivo.nota_fiscal_url}`} target="_blank" rel="noreferrer">Ver Arquivo</a>
                  </p>
                )}
              </div>
            </div>

          </div>
          <div className="ativos-form-actions">
            <Button variant="outline" onClick={() => setModalOpen(false)} type="button">Cancelar</Button>
            <Button variant="primary" type="submit">Salvar Ativo</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
