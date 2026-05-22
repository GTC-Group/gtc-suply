import { useState, useEffect } from 'react';
import { ativosService } from '@/services/ativosService';
import Button from '@/components/Button/Button';
import Input from '@/components/Input/Input';
import Table from '@/components/Table/Table';
import Modal from '@/components/Modal/Modal';
import Select from '@/components/Select/Select';
import { useToast } from '@/hooks/useToast';
import { format, differenceInDays } from 'date-fns';

export default function Manutencoes() {
  const [activeTab, setActiveTab] = useState('historico'); // historico | preventiva
  const [ativos, setAtivos] = useState([]);
  const [manutencoes, setManutencoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  const loadData = async () => {
    try {
      setLoading(true);
      const [ativosRes, manRes] = await Promise.all([
        ativosService.getAtivos(),
        ativosService.getManutencoes()
      ]);
      setAtivos(ativosRes.data);
      setManutencoes(manRes.data);
    } catch (err) {
      toast.error('Erro ao carregar dados de manutenções.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div>
      <div className="manutencoes-subtabs">
        <button
          className={`manutencao-subtab ${activeTab === 'historico' ? 'active' : ''}`}
          onClick={() => setActiveTab('historico')}
        >
          Histórico de Manutenções
        </button>
        <button
          className={`manutencao-subtab ${activeTab === 'preventiva' ? 'active' : ''}`}
          onClick={() => setActiveTab('preventiva')}
        >
          Controle Preventivo
        </button>
      </div>

      {activeTab === 'historico' && (
        <HistoricoManutencoes
          ativos={ativos}
          manutencoes={manutencoes}
          reload={loadData}
        />
      )}

      {activeTab === 'preventiva' && (
        <ControlePreventivo
          ativos={ativos}
          reload={loadData}
        />
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
// COMPONENTE: HISTÓRICO DE MANUTENÇÕES
// ----------------------------------------------------------------------------
function HistoricoManutencoes({ ativos, manutencoes, reload }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMan, setEditingMan] = useState(null);
  const [formData, setFormData] = useState({
    ativo_id: '',
    status: 'Concluído',
    tipo: 'Corretiva',
    data_ocorrencia: '',
    data_acionamento: '',
    colaborador_reportou_nome: '',
    descricao_problema: '',
    houve_substituicao: false,
    patrimonio_antigo: '',
    patrimonio_novo: '',
    assistencia_tecnica: '',
    tipo_reparo: 'Externa',
    data_envio: '',
    data_retorno_prevista_real: '',
    garantia: '',
    valor_orcamento: '',
    tipo_pagamento: 'Boleto à vista',
    status_pagamento: 'Realizado',
    data_vencimento_pagamento: ''
  });
  const [files, setFiles] = useState({ foto: null, orcamento: null, nf: null });
  const toast = useToast();

  const handleOpenModal = (man = null) => {
    setEditingMan(man);
    if (man) {
      setFormData({
        ...man,
        houve_substituicao: man.houve_substituicao || false
      });
    } else {
      setFormData({
        ativo_id: '', status: 'Concluído', tipo: 'Corretiva', data_ocorrencia: '',
        data_acionamento: '', colaborador_reportou_nome: '', descricao_problema: '',
        houve_substituicao: false, patrimonio_antigo: '', patrimonio_novo: '',
        assistencia_tecnica: '', tipo_reparo: 'Externa', data_envio: '', data_retorno_prevista_real: '',
        garantia: '', valor_orcamento: '', tipo_pagamento: 'Boleto à vista', status_pagamento: 'Realizado',
        data_vencimento_pagamento: ''
      });
    }
    setFiles({ foto: null, orcamento: null, nf: null });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...formData };
      
      // Clean up empty strings to null for FastAPI Pydantic schema validation
      const optionalFields = [
        'data_ocorrencia', 'data_acionamento', 'data_envio', 
        'data_retorno_prevista_real', 'data_vencimento_pagamento',
        'colaborador_reportou_id', 'colaborador_reportou_nome',
        'descricao_problema', 'patrimonio_antigo', 'patrimonio_novo',
        'assistencia_tecnica', 'tipo_reparo', 'garantia', 'valor_orcamento',
        'tipo_pagamento', 'status_pagamento'
      ];
      
      optionalFields.forEach(field => {
        if (payload[field] === '') {
          payload[field] = null;
        }
      });

      if (payload.tipo_pagamento === 'Sem Custo/Garantia') {
        payload.valor_orcamento = 0;
        payload.status_pagamento = 'Gratuito';
      } else if (payload.valor_orcamento !== null) {
        payload.valor_orcamento = parseFloat(payload.valor_orcamento) || null;
      }

      let saved;
      if (editingMan) {
        const res = await ativosService.updateManutencao(editingMan.id, payload);
        saved = res.data;
        toast.success('Manutenção atualizada!');
      } else {
        const res = await ativosService.createManutencao(payload);
        saved = res.data;
        toast.success('Manutenção registrada!');
      }

      // Uploads
      if (files.foto && saved.id) await ativosService.uploadManutencaoFile(saved.id, 'foto_problema', files.foto);
      if (files.orcamento && saved.id) await ativosService.uploadManutencaoFile(saved.id, 'orcamento', files.orcamento);
      if (files.nf && saved.id) await ativosService.uploadManutencaoFile(saved.id, 'nota_fiscal_servico', files.nf);

      setModalOpen(false);
      reload();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erro ao salvar manutenção.');
    }
  };

  const columns = [
    { label: 'Tipo', key: 'tipo' },
    {
      label: 'Ativo',
      render: (row) => {
        const ativo = ativos.find(a => a.id === row.ativo_id);
        return ativo ? `${ativo.numero_patrimonio} - ${ativo.nome}` : '-';
      }
    },
    { label: 'Status', render: (row) => <b>{row.status}</b> },
    { label: 'Data', render: (row) => row.data_ocorrencia ? format(new Date(row.data_ocorrencia), 'dd/MM/yyyy') : '-' },
    { label: 'Fornecedor', key: 'assistencia_tecnica' },
    {
      label: 'Ações',
      align: 'right',
      render: (row) => (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="outline" size="sm" onClick={() => handleOpenModal(row)}>Ver/Editar</Button>
        </div>
      )
    }
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
        <Button variant="primary" onClick={() => handleOpenModal()}>+ Nova Manutenção</Button>
      </div>
      <Table columns={columns} data={manutencoes} />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Registro de Manutenção" size="lg">
        <form onSubmit={handleSave}>
          <div className="ativos-form-section">
            <p className="ativos-section-label">Informações Gerais</p>
            <div className="ativos-form-grid cols-2">
              <Select
                id="ativo_id"
                label="Ativo Vinculado *"
                value={formData.ativo_id}
                onChange={e => setFormData({ ...formData, ativo_id: e.target.value })}
                options={ativos.map(a => ({ value: a.id, label: `${a.numero_patrimonio} - ${a.nome}` }))}
                required
              />
              <Select
                id="tipo"
                label="Tipo de Manutenção *"
                value={formData.tipo}
                onChange={e => setFormData({ ...formData, tipo: e.target.value })}
                options={[{ value: 'Corretiva', label: 'Corretiva' }, { value: 'Preventiva', label: 'Preventiva' }]}
                required
              />
            </div>

            <div className="ativos-form-grid cols-2">
              <Select
                id="status"
                label="Status *"
                value={formData.status}
                onChange={e => setFormData({ ...formData, status: e.target.value })}
                options={[
                  { value: 'Novo', label: 'Novo' },
                  { value: 'Concluído', label: 'Concluído' },
                  { value: 'Em execução', label: 'Em execução' },
                  { value: 'Em manutenção externa', label: 'Em manutenção externa' },
                  { value: 'Cancelado', label: 'Cancelado' }
                ]}
                required
              />
              <Input label="Data da Ocorrência" type="date" value={formData.data_ocorrencia || ''} onChange={e => setFormData({ ...formData, data_ocorrencia: e.target.value })} />
            </div>

            <p className="ativos-section-label">Detalhes da Ocorrência</p>
            <div className="ativos-form-grid cols-2">
              <Input label="Colaborador que Reportou" value={formData.colaborador_reportou_nome || ''} onChange={e => setFormData({ ...formData, colaborador_reportou_nome: e.target.value })} />
              <Input label="Assistência Técnica / Fornecedor" value={formData.assistencia_tecnica || ''} onChange={e => setFormData({ ...formData, assistencia_tecnica: e.target.value })} />
            </div>

            <div className="ativos-form-grid cols-1">
              <div className="input-wrapper">
                <label className="input-label" style={{ position: 'static', transform: 'none', marginBottom: '8px', display: 'block', fontSize: 'var(--text-xs)' }}>Descrição do Problema</label>
                <textarea className="input-field" style={{ height: '60px', resize: 'vertical' }} value={formData.descricao_problema || ''} onChange={e => setFormData({ ...formData, descricao_problema: e.target.value })} />
              </div>
            </div>

            <div className="ativos-form-grid cols-1">
              <div className="input-wrapper" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px', background: 'var(--glass-bg)', borderRadius: 'var(--radius)' }}>
                <input type="checkbox" id="houve_sub" checked={formData.houve_substituicao} onChange={e => setFormData({ ...formData, houve_substituicao: e.target.checked })} />
                <label htmlFor="houve_sub" style={{ cursor: 'pointer', margin: 0 }}>Houve substituição de equipamento?</label>
              </div>
            </div>

            {formData.houve_substituicao && (
              <div className="ativos-form-grid cols-2" style={{ padding: '16px', background: 'rgba(255,0,0,0.05)', borderRadius: 'var(--radius)', border: '1px solid rgba(255,0,0,0.1)' }}>
                <Input label="Patrimônio Antigo (Baixa)" value={formData.patrimonio_antigo || ''} onChange={e => setFormData({ ...formData, patrimonio_antigo: e.target.value })} />
                <Input label="Patrimônio Novo (Vínculo)" value={formData.patrimonio_novo || ''} onChange={e => setFormData({ ...formData, patrimonio_novo: e.target.value })} />
              </div>
            )}

            <p className="ativos-section-label">Financeiro</p>
            <div className="ativos-form-grid cols-3">
              <Select
                id="tipo_pagamento"
                label="Tipo de Pagamento"
                value={formData.tipo_pagamento || ''}
                onChange={e => setFormData({ ...formData, tipo_pagamento: e.target.value })}
                options={[
                  { value: 'Boleto à vista', label: 'Boleto à vista' },
                  { value: 'Boleto parcelado', label: 'Boleto parcelado' },
                  { value: 'Transferência', label: 'Transferência' },
                  { value: 'PIX', label: 'PIX' },
                  { value: 'Sem Custo/Garantia', label: 'Sem Custo/Garantia' }
                ]}
              />
              {formData.tipo_pagamento !== 'Sem Custo/Garantia' ? (
                <>
                  <Input label="Valor do Orçamento" type="number" step="0.01" value={formData.valor_orcamento || ''} onChange={e => setFormData({ ...formData, valor_orcamento: e.target.value })} />
                  <Select
                    id="status_pagamento"
                    label="Status Pagamento"
                    value={formData.status_pagamento || ''}
                    onChange={e => setFormData({ ...formData, status_pagamento: e.target.value })}
                    options={[
                      { value: 'Realizado', label: 'Realizado' },
                      { value: 'Pendente', label: 'Pendente' },
                      { value: 'Parcelado', label: 'Parcelado' },
                      { value: 'Cancelado', label: 'Cancelado' }
                    ]}
                  />
                </>
              ) : (
                <div style={{ gridColumn: 'span 2' }} /> // Spacer
              )}
            </div>

            <p className="ativos-section-label">Anexos (Uploads)</p>
            <div className="ativos-form-grid cols-3">
              <div className="input-wrapper">
                <label className="input-label" style={{ position: 'static', transform: 'none', marginBottom: '8px', display: 'block', fontSize: 'var(--text-xs)' }}>Foto do Problema</label>
                <input type="file" className="input-field glass-input" style={{ padding: '8px 16px', height: 'auto' }} onChange={e => setFiles({ ...files, foto: e.target.files[0] })} />
              </div>
              {formData.tipo_pagamento !== 'Sem Custo/Garantia' && (
                <>
                  <div className="input-wrapper">
                    <label className="input-label" style={{ position: 'static', transform: 'none', marginBottom: '8px', display: 'block', fontSize: 'var(--text-xs)' }}>Orçamento</label>
                    <input type="file" className="input-field glass-input" style={{ padding: '8px 16px', height: 'auto' }} onChange={e => setFiles({ ...files, orcamento: e.target.files[0] })} />
                  </div>
                  <div className="input-wrapper">
                    <label className="input-label" style={{ position: 'static', transform: 'none', marginBottom: '8px', display: 'block', fontSize: 'var(--text-xs)' }}>NF de Serviço</label>
                    <input type="file" className="input-field glass-input" style={{ padding: '8px 16px', height: 'auto' }} onChange={e => setFiles({ ...files, nf: e.target.files[0] })} />
                  </div>
                </>
              )}
            </div>

          </div>
          <div className="ativos-form-actions">
            <Button variant="outline" onClick={() => setModalOpen(false)} type="button">Cancelar</Button>
            <Button variant="primary" type="submit">Salvar Registro</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ----------------------------------------------------------------------------
// COMPONENTE: CONTROLE PREVENTIVO
// ----------------------------------------------------------------------------
function ControlePreventivo({ ativos, reload }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedAtivo, setSelectedAtivo] = useState(null);
  const [novaData, setNovaData] = useState('');
  const toast = useToast();

  const preventivos = ativos.filter(a => a.dias_fiscalizacao > 0);

  const getStatus = (proxima) => {
    if (!proxima) return { label: 'Pendente', color: 'gray' };
    const diff = differenceInDays(new Date(proxima), new Date());
    if (diff < 0) return { label: 'Atrasado', color: 'red' };
    if (diff <= 7) return { label: 'Atenção (7 dias)', color: 'orange' };
    return { label: 'No prazo', color: 'green' };
  };

  const handleOpenModal = (ativo) => {
    setSelectedAtivo(ativo);
    setNovaData(ativo.data_proxima_preventiva || '');
    setModalOpen(true);
  };

  const handleConcluir = async () => {
    try {
      await ativosService.concluirPreventiva(selectedAtivo.id, {
        nova_data_proxima: novaData !== selectedAtivo.data_proxima_preventiva ? novaData : null
      });
      toast.success('Preventiva concluída e renovada!');
      setModalOpen(false);
      reload();
    } catch (err) {
      toast.error('Erro ao concluir preventiva.');
    }
  };

  const columns = [
    { label: 'Patrimônio', key: 'numero_patrimonio' },
    { label: 'Nome do Ativo', key: 'nome' },
    { label: 'Ciclo (Dias)', key: 'dias_fiscalizacao' },
    { label: 'Última Prev.', render: (row) => row.data_ultima_preventiva ? format(new Date(row.data_ultima_preventiva), 'dd/MM/yyyy') : '-' },
    { label: 'Próxima Prev.', render: (row) => row.data_proxima_preventiva ? format(new Date(row.data_proxima_preventiva), 'dd/MM/yyyy') : '-' },
    {
      label: 'Status',
      render: (row) => {
        const st = getStatus(row.data_proxima_preventiva);
        return <span style={{ color: st.color, fontWeight: 'bold' }}>{st.label}</span>;
      }
    },
    {
      label: 'Ações',
      align: 'right',
      render: (row) => (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="primary" size="sm" onClick={() => handleOpenModal(row)}>Gerenciar</Button>
        </div>
      )
    }
  ];

  return (
    <div>
      <p style={{ marginBottom: '16px', color: 'var(--text-secondary)' }}>
        Painel de controle de visitas de rotina (apenas ativos com ciclo de fiscalização configurado).
      </p>
      <Table columns={columns} data={preventivos} />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Gerenciar Preventiva">
        {selectedAtivo && (
          <div>
            <p><strong>Ativo:</strong> {selectedAtivo.numero_patrimonio} - {selectedAtivo.nome}</p>
            <p style={{ marginBottom: '16px' }}><strong>Ciclo Padrão:</strong> {selectedAtivo.dias_fiscalizacao} dias</p>

            <div style={{ marginBottom: '24px' }}>
              <Input
                label="Ajustar Próxima Data Manualmente (Opcional)"
                type="date"
                value={novaData}
                onChange={e => setNovaData(e.target.value)}
              />
              <span style={{ fontSize: '12px', color: 'gray' }}>
                Se não preenchido, o sistema calculará automaticamente com base no ciclo padrão.
              </span>
            </div>

            <div className="ativos-form-actions" style={{ borderTop: 'none', marginTop: 0 }}>
              <Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button>
              <Button variant="primary" onClick={handleConcluir}>Concluir Preventiva Atual</Button>
            </div>

            <p style={{ fontSize: '12px', color: 'orange', marginTop: '16px', textAlign: 'right' }}>
              Ao concluir, a data será renovada e um histórico gerado.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
