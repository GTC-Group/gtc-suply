import { useState, useEffect } from 'react';
import api from '@/services/api';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/hooks/useAuth';
import PageHeader from '@/components/PageHeader/PageHeader';
import Button from '@/components/Button/Button';
import Select from '@/components/Select/Select';
import Input from '@/components/Input/Input';
import Modal from '@/components/Modal/Modal';
import Table from '@/components/Table/Table';
import Badge from '@/components/Badge/Badge';
import './Movimentacoes.css';

const TIPOS = [
  { value: '', label: 'Todos os tipos' },
  { value: 'ENTRADA', label: 'Entrada' },
  { value: 'SAIDA', label: 'Saída' },
  { value: 'TRANSFERENCIA', label: 'Transferência' },
  { value: 'DEVOLUCAO', label: 'Devolução' },
  { value: 'AJUSTE', label: 'Ajuste' },
];

const BADGE_MAP = { ENTRADA: 'success', SAIDA: 'danger', TRANSFERENCIA: 'info', DEVOLUCAO: 'warning', AJUSTE: 'primary' };

export default function Movimentacoes() {
  const [movs, setMovs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtros, setFiltros] = useState({ tipo: '', status: '', estoque_origem_id: '', estoque_destino_id: '', data_inicio: '', data_fim: '' });
  const [showFiltros, setShowFiltros] = useState(false);
  const [modalType, setModalType] = useState(null);
  const [selectedTransfer, setSelectedTransfer] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [ultimasSaidas, setUltimasSaidas] = useState([]);
  const [showModalHistorico, setShowModalHistorico] = useState(false);
  const [histFiltros, setHistFiltros] = useState({ data_inicio: '', data_fim: '' });
  const [pendingCount, setPendingCount] = useState(0);

  const [produtos, setProdutos] = useState([]);
  const [estoques, setEstoques] = useState([]);
  const [fornecedores, setFornecedores] = useState([]);
  const [tiposDescarte, setTiposDescarte] = useState([]);

  const [headerForm, setHeaderForm] = useState({});
  const [itemForm, setItemForm] = useState({ produto_id: '', quantidade: '', lote: '', validade: '', valor_unitario: '', loteMode: 'novo', local_prateleira: '' });
  const [itens, setItens] = useState([]);
  const [lotesDisponiveis, setLotesDisponiveis] = useState([]);
  const [produtosNoEstoque, setProdutosNoEstoque] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [localidadesOrigem, setLocalidadesOrigem] = useState([]);
  const [localidadesDestino, setLocalidadesDestino] = useState([]);

  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const { user } = useAuth();

  useEffect(() => { load(); loadSelects(); loadPendingCount(); }, []);
  useEffect(() => { load(); }, [filtros]);

  const loadPendingCount = async () => {
    try {
      const r = await api.get('/estoque/movimentacoes/', { params: { tipo: 'TRANSFERENCIA', status: 'PENDENTE', page_size: 1 } });
      setPendingCount(r.data.total || 0);
    } catch { }
  };

  const load = async () => {
    setLoading(true);
    try {
      const r = await api.get('/estoque/movimentacoes/', {
        params: {
          page_size: 50,
          tipo: filtros.tipo || undefined,
          status: filtros.status || undefined,
          estoque_origem_id: filtros.estoque_origem_id || undefined,
          estoque_destino_id: filtros.estoque_destino_id || undefined,
          data_inicio: filtros.data_inicio || undefined,
          data_fim: filtros.data_fim || undefined
        }
      });
      setMovs(r.data.items);
    } catch { } finally { setLoading(false); }
  };

  const loadSelects = async () => {
    await Promise.all([
      api.get('/estoque/produtos/', { params: { page_size: 500 } }),
      api.get('/estoque/estoques/', { params: { page_size: 100 } }),
      api.get('/estoque/fornecedores/', { params: { page_size: 1000 } }),
      api.get('/users/'),
      api.get('/estoque/movimentacoes/', { params: { tipo: 'TRANSFERENCIA', status: 'PENDENTE', page_size: 1 } }),
      api.get('/estoque/tipos-descarte/')
    ]).then(([p, e, f, u, tr, td]) => {
      setProdutos(p.data.items || []);
      setEstoques(e.data.items || e.data || []);
      setFornecedores(f.data.items || f.data || []);
      setUsuarios(u.data.items || u.data || []);
      setPendingCount(tr.data.total || 0);
      setTiposDescarte(td.data || []);
    }).catch(err => {
      console.error('Erro ao carregar os dados para seleção:', err);
    });
  };

  useEffect(() => {
    if (['saida', 'transferencia'].includes(modalType) && itemForm.produto_id && headerForm.estoque_origem_id) {
      api.get('/estoque/saldos/', { params: { produto_id: itemForm.produto_id, estoque_id: headerForm.estoque_origem_id } })
        .then(res => {
          const disponiveis = res.data.filter(s => s.quantidade_atual > 0);
          disponiveis.sort((a, b) => {
            if (!a.validade) return 1;
            if (!b.validade) return -1;
            return new Date(a.validade) - new Date(b.validade);
          });
          setLotesDisponiveis(disponiveis);
          if (disponiveis.length > 0 && !itemForm.lote) {
            setItemForm(prev => ({ ...prev, lote: disponiveis[0].lote, validade: disponiveis[0].validade || '' }));
          }
        })
        .catch(() => setLotesDisponiveis([]));
    } else if (modalType === 'ajuste' && itemForm.produto_id && headerForm.estoque_origem_id) {
      api.get('/estoque/saldos/', { params: { produto_id: itemForm.produto_id, estoque_id: headerForm.estoque_origem_id } })
        .then(res => setLotesDisponiveis(res.data))
        .catch(() => setLotesDisponiveis([]));
    } else if (modalType === 'entrada' && itemForm.produto_id && itemForm.loteMode === 'existente') {
      api.get('/estoque/saldos/', { params: { produto_id: itemForm.produto_id } })
        .then(res => {
          const uniqueLotes = [];
          const map = new Map();
          for (const item of res.data) {
            if (!map.has(item.lote)) {
              map.set(item.lote, true);
              uniqueLotes.push(item);
            }
          }
          setLotesDisponiveis(uniqueLotes);
        })
        .catch(() => setLotesDisponiveis([]));
    } else {
      setLotesDisponiveis([]);
    }

    if (modalType === 'devolucao' && itemForm.produto_id) {
      loadHistoricoDevolucao();
    } else {
      setUltimasSaidas([]);
    }
  }, [modalType, itemForm.produto_id, headerForm.estoque_origem_id]);

  useEffect(() => {
    if (headerForm.estoque_origem_id) {
      api.get(`/estoque/estoques/${headerForm.estoque_origem_id}/localidades/`, { params: { ativo: true } })
        .then(res => setLocalidadesOrigem(res.data))
        .catch(() => setLocalidadesOrigem([]));
    } else {
      setLocalidadesOrigem([]);
    }
  }, [headerForm.estoque_origem_id]);

  useEffect(() => {
    if (headerForm.estoque_destino_id) {
      api.get(`/estoque/estoques/${headerForm.estoque_destino_id}/localidades/`, { params: { ativo: true } })
        .then(res => setLocalidadesDestino(res.data))
        .catch(() => setLocalidadesDestino([]));
    } else {
      setLocalidadesDestino([]);
    }
  }, [headerForm.estoque_destino_id]);

  useEffect(() => {
    if (['saida', 'transferencia', 'ajuste'].includes(modalType) && headerForm.estoque_origem_id) {
      api.get('/estoque/saldos/', { params: { estoque_id: headerForm.estoque_origem_id } })
        .then(res => {
          const validProductIds = res.data.map(s => s.produto_id);
          const uniqueProductIds = [...new Set(validProductIds)];
          setProdutosNoEstoque(produtos.filter(p => uniqueProductIds.includes(p.id)));
        })
        .catch(() => setProdutosNoEstoque([]));
    } else {
      setProdutosNoEstoque([]);
    }
  }, [modalType, headerForm.estoque_origem_id, produtos]);

  const loadHistoricoDevolucao = async (filters = {}) => {
    try {
      const res = await api.get('/estoque/movimentacoes/', {
        params: {
          tipo: 'SAIDA',
          produto_id: itemForm.produto_id,
          page_size: filters.all ? 100 : 5,
          data_inicio: filters.data_inicio || undefined,
          data_fim: filters.data_fim || undefined
        }
      });
      setUltimasSaidas(res.data.items);
    } catch {
      setUltimasSaidas([]);
    }
  };

  const openModal = (type) => {
    setModalType(type);
    setHeaderForm({
      responsavel_retirada: ['transferencia', 'saida'].includes(type) ? user?.nome : '',
      sem_nota_fiscal: false,
      tipo_compra_descarte: type === 'entrada' ? 'COMPRA' : '',
      data_movimento: new Date().toISOString().split('T')[0],
    });
    setItens([]);
    setItemForm({ produto_id: '', quantidade: '', lote: '', validade: '', valor_unitario: '', loteMode: 'novo', localidade_origem_id: '', localidade_destino_id: '' });
  };

  const addItem = () => {
    if (!itemForm.produto_id || !itemForm.quantidade) {
      return toast.error('Produto e Quantidade são obrigatórios');
    }
    if (modalType === 'entrada' && (!itemForm.lote || !itemForm.validade)) {
      return toast.error('Lote e Validade são obrigatórios na Entrada');
    }
    if (modalType === 'ajuste' && !headerForm.justificativa) {
      return toast.error('Justificativa é obrigatória para Ajuste');
    }
    const prod = produtos.find(p => p.id === itemForm.produto_id);
    let qt = Number(itemForm.quantidade);

    if (modalType === 'ajuste') {
      const loteObj = lotesDisponiveis.find(l => l.lote === itemForm.lote || (!itemForm.lote && l.lote === 'UNICO'));
      const qtAtual = loteObj ? Number(loteObj.quantidade_atual) : 0;
      qt = qt - qtAtual;
      if (qt === 0) return toast.error('A quantidade real informada é igual ao saldo atual.');
    }

    setItens([...itens, {
      ...itemForm,
      quantidade: qt,
      quantidade_real: Number(itemForm.quantidade),
      valor_unitario: itemForm.valor_unitario ? Number(itemForm.valor_unitario) : 0,
      valor_total: itemForm.valor_unitario ? Math.abs(qt) * Number(itemForm.valor_unitario) : 0,
      produto_nome: prod?.nome,
      localidade_origem_id: itemForm.localidade_origem_id || undefined,
      localidade_destino_id: itemForm.localidade_destino_id || undefined,
      localidade_origem_nome: localidadesOrigem.find(l => l.id === itemForm.localidade_origem_id)?.nome,
      localidade_destino_nome: localidadesDestino.find(l => l.id === itemForm.localidade_destino_id)?.nome
    }]);
    setItemForm({ produto_id: '', quantidade: '', lote: '', validade: '', valor_unitario: '', loteMode: 'novo', localidade_origem_id: '', localidade_destino_id: '' });
  };

  const removeItem = (index) => {
    setItens(itens.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (itens.length === 0) return toast.error('Adicione pelo menos um item!');
    if (modalType === 'entrada' && !headerForm.sem_nota_fiscal && !headerForm.numero_nota_fiscal) {
      return toast.error('Informe o Nº da Nota Fiscal ou marque "Sem Nota Fiscal"');
    }

    setSaving(true);
    const endpoints = { entrada: 'entrada', saida: 'saida', transferencia: 'transferencia', devolucao: 'devolucao', ajuste: 'ajuste' };

    const { sem_nota_fiscal, ...rest } = headerForm;
    const payload = {
      tipo: modalType.toUpperCase(),
      ...rest,
      numero_nota_fiscal: sem_nota_fiscal ? null : rest.numero_nota_fiscal,
      itens: itens
    };

    try {
      await api.post(`/estoque/movimentacoes/${endpoints[modalType]}/`, payload);
      toast.success('Movimentação registrada!');
      setModalType(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erro ao registrar');
    } finally {
      setSaving(false);
    }
  };

  const handleAcceptTransfer = async () => {
    setSaving(true);
    try {
      await api.post(`/estoque/movimentacoes/transferencia/${selectedTransfer.id}/aceitar/`);
      toast.success('Transferência concluída!');
      setSelectedTransfer(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erro ao aceitar transferência');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'criado_em', label: 'Data', render: r => new Date(r.criado_em).toLocaleString('pt-BR') },
    { key: 'tipo', label: 'Tipo', render: r => <Badge variant={BADGE_MAP[r.tipo] || 'default'}>{r.tipo}</Badge> },
    { key: 'produtos', label: 'Produtos', render: r => r.itens?.length > 1 ? `${r.itens.length} itens` : (r.itens?.[0]?.produto_nome || '—') },
    { key: 'quantidade', label: 'Qtd Total', render: r => r.itens?.reduce((acc, curr) => acc + curr.quantidade, 0) || '—' },
    { key: 'estoque_origem_nome', label: 'Origem', render: r => r.estoque_origem_nome || '—' },
    { key: 'estoque_destino_nome', label: 'Destino', render: r => r.estoque_destino_nome || '—' },
    { key: 'usuario_nome', label: 'Usuário' },
    { key: 'status', label: 'Status', render: r => <Badge variant={r.status === 'CONCLUIDO' ? 'success' : 'warning'}>{r.status}</Badge> },
    {
      key: 'actions',
      label: 'Ações',
      render: r => r.tipo === 'TRANSFERENCIA' && r.status === 'PENDENTE' ? (
        <Button size="sm" onClick={(e) => { e.stopPropagation(); setSelectedTransfer(r); }}>Avaliar</Button>
      ) : '—'
    }
  ];

  const prodOpts = (['saida', 'transferencia', 'ajuste'].includes(modalType) && headerForm.estoque_origem_id)
    ? produtosNoEstoque.map(p => ({ value: p.id, label: p.nome }))
    : produtos.map(p => ({ value: p.id, label: p.nome }));
  const estOpts = estoques.map(e => ({ value: e.id, label: e.nome }));
  const fornOpts = fornecedores.map(f => ({ value: f.id, label: f.razao_social }));
  const descarteOpts = tiposDescarte.map(t => ({ value: t.nome, label: t.nome }));

  const renderCart = () => (
    <div className="mov-cart-section">
      <div className="mov-cart-header">
        <h4>Itens da Movimentação</h4>
      </div>

      {modalType === 'entrada' && (
        <div className="mov-lote-toggle">
          <button type="button" className={itemForm.loteMode === 'novo' ? 'active' : ''} onClick={() => setItemForm({ ...itemForm, loteMode: 'novo', lote: '', validade: '' })}>Lote Novo</button>
          <button type="button" className={itemForm.loteMode === 'existente' ? 'active' : ''} onClick={() => setItemForm({ ...itemForm, loteMode: 'existente', lote: '', validade: '' })}>Lote Existente</button>
        </div>
      )}

      <div className="mov-cart-add-row">
        <Select id="i-prod" label="Produto *" value={itemForm.produto_id} onChange={e => {
          setItemForm({ ...itemForm, produto_id: e.target.value, lote: '', validade: '' })
        }} options={prodOpts} />

        {['saida', 'transferencia'].includes(modalType) || (modalType === 'ajuste' && headerForm.estoque_origem_id) || (modalType === 'entrada' && itemForm.loteMode === 'existente') ? (
          <div>
            <Select id="i-lote" label={modalType === 'ajuste' || modalType === 'entrada' ? 'Lote' : 'Lote (FEFO)'} value={itemForm.lote} onChange={e => {
              const selectedLote = lotesDisponiveis.find(l => l.lote === e.target.value);
              setItemForm({ ...itemForm, lote: e.target.value, validade: selectedLote?.validade || '' });
            }}
              options={lotesDisponiveis.map(l => ({
                value: l.lote,
                label: `${l.lote || 'UNICO'} - Saldo: ${l.quantidade_atual} ${l.validade ? `(Val: ${new Date(l.validade).toLocaleDateString()})` : ''}`
              }))}
              placeholder="Selecione um lote"
            />
            {modalType === 'ajuste' && itemForm.lote && (
              <div className="mov-lote-info">Saldo atual: <span className="badge-saldo">{lotesDisponiveis.find(l => l.lote === itemForm.lote || (!itemForm.lote && l.lote === 'UNICO'))?.quantidade_atual || 0}</span></div>
            )}
          </div>
        ) : (
          <Input id="i-lote" label="Lote" value={itemForm.lote} onChange={e => setItemForm({ ...itemForm, lote: e.target.value })} />
        )}

        {(!['saida', 'transferencia', 'ajuste'].includes(modalType) || (modalType === 'entrada' && itemForm.loteMode === 'novo')) && (
          <Input id="i-val" label="Validade" type="date" value={itemForm.validade} onChange={e => setItemForm({ ...itemForm, validade: e.target.value })} />
        )}

        <Input id="i-qty" label={modalType === 'ajuste' ? "Qtd Real *" : "Qtd *"} type="number" value={itemForm.quantidade} onChange={e => setItemForm({ ...itemForm, quantidade: e.target.value })} />

        {['entrada', 'transferencia'].includes(modalType) && (
          <Input id="i-vu" label="Val. Unit" type="number" step="0.01" value={itemForm.valor_unitario} onChange={e => setItemForm({ ...itemForm, valor_unitario: e.target.value })} />
        )}
        
        {['saida', 'transferencia', 'ajuste'].includes(modalType) && headerForm.estoque_origem_id && (
          <Select id="i-loc-orig" label="Local Origem" value={itemForm.localidade_origem_id} onChange={e => setItemForm({ ...itemForm, localidade_origem_id: e.target.value })}
            options={localidadesOrigem.map(l => ({ value: l.id, label: l.nome }))} placeholder="Opcional" />
        )}

        {['entrada', 'transferencia', 'devolucao'].includes(modalType) && headerForm.estoque_destino_id && (
          <Select id="i-loc-dest" label="Local Destino" value={itemForm.localidade_destino_id} onChange={e => setItemForm({ ...itemForm, localidade_destino_id: e.target.value })}
            options={localidadesDestino.map(l => ({ value: l.id, label: l.nome }))} placeholder="Opcional" />
        )}

        <div className="input-group">
          <label>&nbsp;</label>
          <Button type="button" onClick={addItem} variant="secondary">Adicionar</Button>
        </div>
      </div>
      {modalType === 'devolucao' && ultimasSaidas.length > 0 && (
        <div className="mov-historico-box">
          <div className="mov-historico-header">
            <h5>Últimas saídas deste produto</h5>
            <Button variant="ghost" size="sm" onClick={() => setShowModalHistorico(true)}>Mostrar Mais...</Button>
          </div>
          <table className="mov-cart-table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Origem</th>
                <th>Loc. Origem</th>
                <th>Responsável</th>
                <th>Lote</th>
                <th>Validade</th>
                <th>Qtd</th>
              </tr>
            </thead>
            <tbody>
              {ultimasSaidas.map((s, idx) => {
                const item = s.itens.find(i => i.produto_id === itemForm.produto_id);
                return (
                  <tr key={idx}>
                    <td>{new Date(s.data_movimento).toLocaleDateString()}</td>
                    <td>{s.estoque_origem_nome}</td>
                    <td>{item?.localidade_origem_nome || '—'}</td>
                    <td>{s.responsavel_retirada || s.usuario_nome}</td>
                    <td>{item?.lote || '—'}</td>
                    <td>{item?.validade ? new Date(item.validade).toLocaleDateString() : '—'}</td>
                    <td>{item?.quantidade || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {itens.length > 0 && (
        <table className="mov-cart-table" style={{ marginTop: 'var(--space-4)' }}>
          <thead>
            <tr>
              <th>Produto</th>
              <th>Qtd</th>
              {modalType === 'ajuste' && <th>Ajuste</th>}
              <th>Lote</th>
              {['saida', 'transferencia', 'ajuste'].includes(modalType) && <th>Loc. Origem</th>}
              {['entrada', 'transferencia', 'devolucao'].includes(modalType) && <th>Loc. Destino</th>}
              {['entrada', 'transferencia'].includes(modalType) && <th>Val. Unit</th>}
              {['entrada', 'transferencia'].includes(modalType) && <th>Total</th>}
              <th></th>
            </tr>
          </thead>
          <tbody>
            {itens.map((item, idx) => (
              <tr key={idx}>
                <td>{item.produto_nome}</td>
                <td>{item.quantidade_real || item.quantidade}</td>
                {modalType === 'ajuste' && <td><Badge variant={item.quantidade > 0 ? 'success' : 'danger'}>{item.quantidade > 0 ? `+${item.quantidade}` : item.quantidade}</Badge></td>}
                <td>{item.lote || 'UNICO'}{item.validade ? ` (${new Date(item.validade).toLocaleDateString()})` : ''}</td>
                {['saida', 'transferencia', 'ajuste'].includes(modalType) && <td>{item.localidade_origem_nome || '—'}</td>}
                {['entrada', 'transferencia', 'devolucao'].includes(modalType) && <td>{item.localidade_destino_nome || '—'}</td>}
                {['entrada', 'transferencia'].includes(modalType) && <td>R$ {Number(item.valor_unitario)?.toFixed(2) || '0.00'}</td>}
                {['entrada', 'transferencia'].includes(modalType) && <td>R$ {Number(item.valor_total)?.toFixed(2) || '0.00'}</td>}
                <td style={{ textAlign: 'right' }}><button type="button" className="mov-cart-remove" onClick={() => removeItem(idx)}>Remover</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  return (
    <div>
      <PageHeader title="Movimentações" subtitle="Registro de movimentações em lote (carrinho)"
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="success" size="sm" onClick={() => openModal('entrada')}>+ Entrada</Button>
            <Button variant="danger" size="sm" onClick={() => openModal('saida')}>- Saída</Button>
            <Button variant="secondary" size="sm" onClick={() => openModal('transferencia')}>
              ↔ Transferir
              {pendingCount > 0 && <span className="mov-pending-badge">{pendingCount}</span>}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => openModal('devolucao')}>↩ Devolver</Button>
            <Button variant="ghost" size="sm" onClick={() => openModal('ajuste')}>± Ajuste</Button>
          </div>
        }
      />

      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
          <div style={{ width: 200 }}>
            <Select id="filter-tipo" value={filtros.tipo} onChange={e => setFiltros({ ...filtros, tipo: e.target.value })} options={TIPOS.slice(1)} placeholder="Todos os tipos" />
          </div>
          <Button variant="ghost" onClick={() => setShowFiltros(!showFiltros)}>
            {showFiltros ? 'Ocultar Filtros' : 'Filtros Avançados'}
          </Button>
          {(filtros.tipo || filtros.status || filtros.estoque_origem_id || filtros.estoque_destino_id || filtros.data_inicio) && (
            <Button variant="ghost" size="sm" onClick={() => setFiltros({ tipo: '', status: '', estoque_origem_id: '', estoque_destino_id: '', data_inicio: '', data_fim: '', produto_id: '', usuario_id: '' })}>Limpar Filtros</Button>
          )}
        </div>

        {showFiltros && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, padding: 16, background: 'var(--surface-50)', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
            <Select id="filter-status" label="Status" value={filtros.status} onChange={e => setFiltros({ ...filtros, status: e.target.value })} options={[{ value: 'CONCLUIDO', label: 'Concluído' }, { value: 'PENDENTE', label: 'Pendente' }, { value: 'EM_TRANSITO', label: 'Em Trânsito' }]} />
            <Select id="filter-origem" label="Estoque Origem" value={filtros.estoque_origem_id} onChange={e => setFiltros({ ...filtros, estoque_origem_id: e.target.value })} options={estOpts} />
            <Select id="filter-destino" label="Estoque Destino" value={filtros.estoque_destino_id} onChange={e => setFiltros({ ...filtros, estoque_destino_id: e.target.value })} options={estOpts} />
            <Select id="filter-tipo" label="Tipo" value={filtros.tipo} onChange={e => setFiltros({ ...filtros, tipo: e.target.value })}
              options={[{ value: 'ENTRADA', label: 'Entrada' }, { value: 'SAIDA', label: 'Saída' }, { value: 'TRANSFERENCIA', label: 'Transferência' }, { value: 'AJUSTE', label: 'Ajuste' }]} />
            <Select id="filter-prod" label="Produto" value={filtros.produto_id} onChange={e => setFiltros({ ...filtros, produto_id: e.target.value })} options={produtos.map(p => ({ value: p.id, label: p.nome }))} />
            <Select id="filter-usr" label="Usuário" value={filtros.usuario_id} onChange={e => setFiltros({ ...filtros, usuario_id: e.target.value })} options={usuarios.map(u => ({ value: u.id, label: u.nome }))} />
            <Input id="filter-dti" label="Data Início" type="date" value={filtros.data_inicio} onChange={e => setFiltros({ ...filtros, data_inicio: e.target.value })} />
            <Input id="filter-dtf" label="Data Fim" type="date" value={filtros.data_fim} onChange={e => setFiltros({ ...filtros, data_fim: e.target.value })} />
          </div>
        )}
      </div>

      <Table columns={columns} data={movs} loading={loading} onRowClick={(r) => setSelectedDetail(r)} />

      <Modal isOpen={!!modalType} onClose={() => setModalType(null)}
        title={`Registrar ${modalType?.toUpperCase()}`} size="lg"
        footer={<><Button variant="ghost" onClick={() => setModalType(null)}>Cancelar</Button><Button onClick={handleSubmit} loading={saving}>Salvar Movimentação</Button></>}>

        <form onSubmit={handleSubmit} className="mov-form-section">

          {modalType === 'entrada' && (
            <>
              <p className="mov-section-label">Dados da Entrada</p>
              <div className="mov-form-grid cols-2">
                <Select id="h-dest" label="Estoque Destino *" value={headerForm.estoque_destino_id || ''} onChange={e => setHeaderForm({ ...headerForm, estoque_destino_id: e.target.value })} options={estOpts} />
                <Select id="h-forn" label="Fornecedor" value={headerForm.fornecedor_id || ''} onChange={e => setHeaderForm({ ...headerForm, fornecedor_id: e.target.value })} options={fornOpts} />
              </div>
              <div className="mov-form-grid cols-3" style={{ alignItems: 'flex-start' }}>
                <Select id="h-tipo-compra" label="Tipo de Compra *" value={headerForm.tipo_compra_descarte || 'COMPRA'} onChange={e => setHeaderForm({ ...headerForm, tipo_compra_descarte: e.target.value })} options={[{ value: 'COMPRA', label: 'Compra' }, { value: 'BONIFICACAO', label: 'Bonificação' }]} />
                <Input id="h-data" label="Data Movimento" type="date" value={headerForm.data_movimento || ''} onChange={e => setHeaderForm({ ...headerForm, data_movimento: e.target.value })} />
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {!headerForm.sem_nota_fiscal && (
                    <Input id="h-nf" label="Nº Nota Fiscal *" value={headerForm.numero_nota_fiscal || ''} onChange={e => setHeaderForm({ ...headerForm, numero_nota_fiscal: e.target.value })} />
                  )}
                  <div className="mov-checkbox-row" style={{ marginTop: headerForm.sem_nota_fiscal ? '32px' : '4px' }}>
                    <input type="checkbox" id="h-sem-nf" checked={headerForm.sem_nota_fiscal || false} onChange={e => setHeaderForm({ ...headerForm, sem_nota_fiscal: e.target.checked })} />
                    <label htmlFor="h-sem-nf">Sem Nota Fiscal</label>
                  </div>
                </div>
              </div>
            </>
          )}

          {modalType === 'saida' && (
            <>
              <p className="mov-section-label">Dados da Saída</p>
              <div className="mov-form-grid cols-2">
                <Select id="h-orig" label="Estoque Origem *" value={headerForm.estoque_origem_id || ''} onChange={e => setHeaderForm({ ...headerForm, estoque_origem_id: e.target.value })} options={estOpts} />
                <Select id="h-desc" label="Tipo de Saída *" value={headerForm.tipo_compra_descarte || ''} onChange={e => setHeaderForm({ ...headerForm, tipo_compra_descarte: e.target.value })} options={[{ value: 'USO_INTERNO', label: 'Uso Interno' }, { value: 'DESCARTE', label: 'Descarte' }]} />
              </div>
              <div className="mov-form-grid cols-2">
                <Input id="h-resp" label="Responsável Retirada" value={headerForm.responsavel_retirada || ''} readOnly style={{ opacity: 0.7 }} />
                <Input id="h-motivo" label="Motivo" value={headerForm.motivo || ''} onChange={e => setHeaderForm({ ...headerForm, motivo: e.target.value })} />
              </div>
            </>
          )}

          {modalType === 'transferencia' && (
            <>
              <p className="mov-section-label">Dados da Transferência</p>
              <div className="mov-form-grid cols-2">
                <Select id="h-orig" label="Estoque Origem *" value={headerForm.estoque_origem_id || ''} onChange={e => setHeaderForm({ ...headerForm, estoque_origem_id: e.target.value })} options={estOpts} />
                <Select id="h-dest" label="Estoque Destino *" value={headerForm.estoque_destino_id || ''} onChange={e => setHeaderForm({ ...headerForm, estoque_destino_id: e.target.value })} options={estOpts} />
              </div>
              <div className="mov-form-grid cols-2">
                <Input id="h-resp" label="Responsável" value={headerForm.responsavel_retirada || ''} readOnly style={{ opacity: 0.7 }} />
                <Input id="h-motivo" label="Motivo" value={headerForm.motivo || ''} onChange={e => setHeaderForm({ ...headerForm, motivo: e.target.value })} />
              </div>
            </>
          )}

          {modalType === 'devolucao' && (
            <>
              <p className="mov-section-label">Dados da Devolução</p>
              <div className="mov-form-grid cols-2">
                <Select id="h-dest" label="Estoque Destino *" value={headerForm.estoque_destino_id || ''} onChange={e => setHeaderForm({ ...headerForm, estoque_destino_id: e.target.value })} options={estOpts} />
                <Input id="h-motivo" label="Motivo" value={headerForm.motivo || ''} onChange={e => setHeaderForm({ ...headerForm, motivo: e.target.value })} />
              </div>
            </>
          )}

          {modalType === 'ajuste' && (
            <>
              <p className="mov-section-label">Dados do Ajuste</p>
              <div className="mov-form-grid cols-3">
                <Select id="h-orig" label="Estoque Afetado *" value={headerForm.estoque_origem_id || ''} onChange={e => setHeaderForm({ ...headerForm, estoque_origem_id: e.target.value })} options={estOpts} />
                <Input id="h-motivo" label="Motivo *" value={headerForm.motivo || ''} onChange={e => setHeaderForm({ ...headerForm, motivo: e.target.value })} />
                <Input id="h-just" label="Justificativa *" value={headerForm.justificativa || ''} onChange={e => setHeaderForm({ ...headerForm, justificativa: e.target.value })} />
              </div>
            </>
          )}

          {renderCart()}

        </form>
      </Modal>

      {/* Accept Transfer Modal */}
      {selectedTransfer && (
        <Modal isOpen={!!selectedTransfer} onClose={() => setSelectedTransfer(null)}
          title="Avaliar Transferência Pendente" size="md"
          footer={<><Button variant="ghost" onClick={() => setSelectedTransfer(null)}>Cancelar</Button><Button variant="success" onClick={handleAcceptTransfer} loading={saving}>Aceitar e Concluir</Button></>}>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="mov-detail-grid">
              <div className="mov-detail-item"><span className="mov-detail-label">Origem</span><span className="mov-detail-value">{selectedTransfer.estoque_origem_nome}</span></div>
              <div className="mov-detail-item"><span className="mov-detail-label">Destino</span><span className="mov-detail-value">{selectedTransfer.estoque_destino_nome}</span></div>
              <div className="mov-detail-item"><span className="mov-detail-label">Usuário Solicitante</span><span className="mov-detail-value">{selectedTransfer.usuario_nome}</span></div>
            </div>

            <h4 style={{ marginTop: '1rem' }}>Itens a serem recebidos:</h4>
            <table className="mov-cart-table">
              <thead>
                <tr><th>Produto</th><th>Qtd</th><th>Lote</th><th>Loc. Origem</th><th>Loc. Destino</th></tr>
              </thead>
              <tbody>
                {selectedTransfer.itens?.map((item, idx) => (
                  <tr key={idx}>
                    <td>{item.produto_nome}</td>
                    <td>{item.quantidade}</td>
                    <td>{item.lote || 'UNICO'}</td>
                    <td>{item.localidade_origem_nome || '—'}</td>
                    <td>{item.localidade_destino_nome || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Ao aceitar, os itens serão adicionados ao saldo do estoque de destino.</p>
          </div>
        </Modal>
      )}

      {/* Movement Detail Modal */}
      {selectedDetail && (
        <Modal isOpen={!!selectedDetail} onClose={() => setSelectedDetail(null)}
          title={`Detalhes da Movimentação - ${selectedDetail.tipo}`} size="md"
          footer={<Button onClick={() => setSelectedDetail(null)}>Fechar</Button>}>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="mov-detail-grid">
              <div className="mov-detail-item"><span className="mov-detail-label">Data</span><span className="mov-detail-value">{new Date(selectedDetail.criado_em).toLocaleString('pt-BR')}</span></div>
              <div className="mov-detail-item"><span className="mov-detail-label">Status</span><span className="mov-detail-value"><Badge variant={selectedDetail.status === 'CONCLUIDO' ? 'success' : 'warning'}>{selectedDetail.status}</Badge></span></div>
              <div className="mov-detail-item"><span className="mov-detail-label">Origem</span><span className="mov-detail-value">{selectedDetail.estoque_origem_nome || '—'}</span></div>
              <div className="mov-detail-item"><span className="mov-detail-label">Destino</span><span className="mov-detail-value">{selectedDetail.estoque_destino_nome || '—'}</span></div>
              <div className="mov-detail-item"><span className="mov-detail-label">Usuário</span><span className="mov-detail-value">{selectedDetail.usuario_nome}</span></div>
              {selectedDetail.tipo_compra_descarte && <div className="mov-detail-item"><span className="mov-detail-label">Subtipo</span><span className="mov-detail-value">{selectedDetail.tipo_compra_descarte}</span></div>}
              {selectedDetail.numero_nota_fiscal && <div className="mov-detail-item"><span className="mov-detail-label">NF</span><span className="mov-detail-value">{selectedDetail.numero_nota_fiscal}</span></div>}
            </div>

            {selectedDetail.motivo && (
              <div className="mov-detail-item" style={{ marginBottom: '1rem' }}><span className="mov-detail-label">Motivo</span><span className="mov-detail-value">{selectedDetail.motivo}</span></div>
            )}
            {selectedDetail.justificativa && (
              <div className="mov-detail-item" style={{ marginBottom: '1rem' }}><span className="mov-detail-label">Justificativa</span><span className="mov-detail-value">{selectedDetail.justificativa}</span></div>
            )}

            <h4>Itens Movimentados:</h4>
            <table className="mov-cart-table">
              <thead>
                <tr><th>Produto</th><th>Qtd</th><th>Lote</th><th>Validade</th><th>Loc. Origem</th><th>Loc. Destino</th></tr>
              </thead>
              <tbody>
                {selectedDetail.itens?.map((item, idx) => (
                  <tr key={idx}>
                    <td>{item.produto_nome}</td>
                    <td>{item.quantidade}</td>
                    <td>{item.lote || '—'}</td>
                    <td>{item.validade ? new Date(item.validade).toLocaleDateString() : '—'}</td>
                    <td>{item.localidade_origem_nome || '—'}</td>
                    <td>{item.localidade_destino_nome || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}

      {showModalHistorico && (
        <Modal isOpen={showModalHistorico} onClose={() => setShowModalHistorico(false)}
          title="Histórico de Saídas" size="lg"
          footer={<Button onClick={() => setShowModalHistorico(false)}>Fechar</Button>}>

          <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
            <Input label="Data Início" type="date" value={histFiltros.data_inicio} onChange={e => setHistFiltros({ ...histFiltros, data_inicio: e.target.value })} />
            <Input label="Data Fim" type="date" value={histFiltros.data_fim} onChange={e => setHistFiltros({ ...histFiltros, data_fim: e.target.value })} />
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <Button onClick={() => loadHistoricoDevolucao({ all: true, ...histFiltros })}>Filtrar</Button>
            </div>
          </div>

          <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
            <table className="mov-cart-table">
              <thead><tr><th>Data</th><th>Origem</th><th>Loc. Origem</th><th>Responsável</th><th>Lote</th><th>Validade</th><th>Qtd</th></tr></thead>
              <tbody>
                {ultimasSaidas.map((s, idx) => {
                  const item = s.itens.find(i => i.produto_id === itemForm.produto_id);
                  return (
                    <tr key={idx}>
                      <td>{new Date(s.data_movimento).toLocaleString('pt-BR')}</td>
                      <td>{s.estoque_origem_nome}</td>
                      <td>{item?.localidade_origem_nome || '—'}</td>
                      <td>{s.responsavel_retirada || s.usuario_nome}</td>
                      <td>{item?.lote || 'UNICO'}</td>
                      <td>{item?.validade ? new Date(item.validade).toLocaleDateString() : '—'}</td>
                      <td>{item?.quantidade || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {ultimasSaidas.length === 0 && <p style={{ textAlign: 'center', marginTop: 16 }}>Nenhum registro encontrado.</p>}
          </div>
        </Modal>
      )}
    </div>
  );
}
