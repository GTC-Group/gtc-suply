import { useState, useEffect } from 'react';
import api from '@/services/api';
import { useToast } from '@/hooks/useToast';
import PageHeader from '@/components/PageHeader/PageHeader';
import Button from '@/components/Button/Button';
import Select from '@/components/Select/Select';
import Input from '@/components/Input/Input';
import Table from '@/components/Table/Table';
import Badge from '@/components/Badge/Badge';
import './Relatorios.css';

const TIPO_OPTIONS = [
  { value: 'movimentacoes', label: 'Movimentações' },
  { value: 'saldos', label: 'Saldos por Estoque' },
  { value: 'perdas', label: 'Perdas e Vencimentos' },
];

const TIPO_MOV_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'ENTRADA', label: 'Entrada' },
  { value: 'SAIDA', label: 'Saída' },
  { value: 'TRANSFERENCIA', label: 'Transferência' },
  { value: 'DEVOLUCAO', label: 'Devolução' },
  { value: 'AJUSTE', label: 'Ajuste' },
];

export default function Relatorios() {
  const [tipo, setTipo] = useState('movimentacoes');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [tipoMov, setTipoMov] = useState('');
  const [estoqueId, setEstoqueId] = useState('');
  const [lote, setLote] = useState('');
  const [validade, setValidade] = useState('');
  const [estoques, setEstoques] = useState([]);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  useEffect(() => {
    loadEstoques();
  }, []);

  const loadEstoques = async () => {
    try {
      const res = await api.get('/estoque/estoques/');
      setEstoques(res.data.map((e) => ({ value: e.id, label: e.nome })));
    } catch {}
  };

  const handleSearch = async () => {
    setLoading(true);
    try {
      const params = {};
      if (dataInicio) params.data_inicio = dataInicio;
      if (dataFim) params.data_fim = dataFim;
      if (tipoMov && tipo === 'movimentacoes') params.tipo = tipoMov;
      if (estoqueId && tipo === 'saldos') params.estoque_id = estoqueId;
      if (lote && tipo === 'saldos') params.lote = lote;
      if (validade && tipo === 'saldos') params.validade = validade;

      const res = await api.get(`/estoque/relatorios/${tipo}/`, { params });
      setData(res.data);
    } catch {
      toast.error('Erro ao gerar relatório');
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      const params = { tipo_relatorio: tipo };
      if (dataInicio) params.data_inicio = dataInicio;
      if (dataFim) params.data_fim = dataFim;

      const res = await api.get('/estoque/relatorios/exportar/csv/', {
        params,
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `relatorio_${tipo}_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Exportação concluída!');
    } catch {
      toast.error('Erro na exportação');
    } finally {
      setExporting(false);
    }
  };

  const getColumns = () => {
    if (tipo === 'movimentacoes') {
      return [
        {
          key: 'data', label: 'Data',
          render: (r) => new Date(r.data).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }),
        },
        {
          key: 'tipo', label: 'Tipo',
          render: (r) => <Badge variant={r.tipo === 'ENTRADA' ? 'success' : r.tipo === 'SAIDA' ? 'danger' : 'info'}>{r.tipo}</Badge>,
        },
        { key: 'subtipo', label: 'Subtipo', render: (r) => r.subtipo || '—' },
        { key: 'produto', label: 'Produto' },
        { key: 'quantidade', label: 'Qtd.' },
        { key: 'origem', label: 'Origem' },
        { key: 'destino', label: 'Destino' },
        { key: 'usuario', label: 'Usuário' },
        { key: 'nf', label: 'NF', render: (r) => r.nf || '—' },
        { key: 'lote', label: 'Lote', render: (r) => r.lote || '—' },
      ];
    }
    if (tipo === 'saldos') {
      return [
        { key: 'produto', label: 'Produto' },
        { key: 'estoque', label: 'Estoque' },
        { key: 'lote', label: 'Lote', render: r => r.lote || 'UNICO' },
        { key: 'validade', label: 'Validade', render: r => r.validade ? new Date(r.validade).toLocaleDateString('pt-BR') : '—' },
        { key: 'quantidade', label: 'Quantidade Atual' },
        {
          key: 'atualizado', label: 'Atualizado em',
          render: (r) => new Date(r.atualizado).toLocaleDateString('pt-BR'),
        },
      ];
    }
    // perdas
    return [
      {
        key: 'data', label: 'Data',
        render: (r) => new Date(r.data).toLocaleDateString('pt-BR'),
      },
      {
        key: 'tipo', label: 'Tipo',
        render: (r) => <Badge variant="danger">{r.tipo}</Badge>,
      },
      { key: 'produto', label: 'Produto' },
      { key: 'quantidade', label: 'Qtd.' },
      { key: 'motivo', label: 'Motivo', render: (r) => r.motivo || '—' },
      { key: 'justificativa', label: 'Justificativa', render: (r) => r.justificativa || '—' },
    ];
  };

  return (
    <div>
      <PageHeader
        title="Relatórios"
        subtitle="Análise e exportação de dados do estoque"
        actions={
          <Button variant="secondary" onClick={handleExportCSV} loading={exporting} icon="📥">
            Exportar CSV
          </Button>
        }
      />

      {/* Filters */}
      <div className="relatorios-filters glass-card-solid animate-fadeInUp">
        <div className="relatorios-filters-row">
          <Select
            id="rel-tipo"
            label="Tipo de Relatório"
            value={tipo}
            onChange={(e) => { setTipo(e.target.value); setData([]); }}
            options={TIPO_OPTIONS}
          />
          {tipo === 'movimentacoes' && (
            <Select
              id="rel-tipo-mov"
              label="Tipo de Movimentação"
              value={tipoMov}
              onChange={(e) => setTipoMov(e.target.value)}
              options={TIPO_MOV_OPTIONS}
              placeholder="Todos"
            />
          )}
          {tipo === 'saldos' && (
            <>
              <Select id="f-est" label="Estoque" value={estoqueId} onChange={e => setEstoqueId(e.target.value)} options={estoques} placeholder="Todos" />
              <Input id="f-lote" label="Lote" value={lote} onChange={e => setLote(e.target.value)} />
              <Input id="f-val" label="Validade" type="date" value={validade} onChange={e => setValidade(e.target.value)} />
            </>
          )}
        </div>
        <div className="relatorios-filters-row">
          <Input
            id="rel-dt-ini"
            label="Data Início"
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
          />
          <Input
            id="rel-dt-fim"
            label="Data Fim"
            type="date"
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
          />
          <div className="relatorios-filters-actions">
            <Button onClick={handleSearch} loading={loading}>Gerar Relatório</Button>
          </div>
        </div>
      </div>

      {/* Results */}
      {data.length > 0 && (
        <div className="relatorios-results animate-fadeInUp stagger-2">
          <div className="relatorios-summary glass-card-solid">
            <span className="relatorios-count">{data.length} registros encontrados</span>
          </div>
          <Table columns={getColumns()} data={data} loading={loading} />
        </div>
      )}

      {!loading && data.length === 0 && (
        <div className="relatorios-empty glass-card-solid animate-fadeInUp stagger-2">
          <span className="relatorios-empty-icon">📋</span>
          <p>Selecione os filtros e clique em "Gerar Relatório"</p>
        </div>
      )}
    </div>
  );
}
