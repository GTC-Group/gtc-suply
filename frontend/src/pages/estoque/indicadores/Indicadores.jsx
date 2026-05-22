import { useState, useEffect } from 'react';
import api from '@/services/api';
import { useToast } from '@/hooks/useToast';
import PageHeader from '@/components/PageHeader/PageHeader';
import Button from '@/components/Button/Button';
import Badge from '@/components/Badge/Badge';
import Card from '@/components/Card/Card';
import Input from '@/components/Input/Input';
import Select from '@/components/Select/Select';
import './Indicadores.css';

export default function Indicadores() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const toast = useToast();

  const [filtros, setFiltros] = useState({ search: '', fornecedor_id: '', estoque_id: '' });
  const [fornOpts, setFornOpts] = useState([]);
  const [estOpts, setEstOpts] = useState([]);

  useEffect(() => {
    const loadOpts = async () => {
      try {
        const [resForn, resEst] = await Promise.all([
          api.get('/estoque/fornecedores/'),
          api.get('/estoque/estoques/')
        ]);
        setFornOpts([{ value: '', label: 'Todos os fornecedores' }, ...resForn.data.map(f => ({ value: f.id, label: f.razao_social }))]);
        setEstOpts([{ value: '', label: 'Todos os estoques' }, ...resEst.data.map(e => ({ value: e.id, label: e.nome }))]);
      } catch (err) {
        console.error(err);
      }
    };
    loadOpts();
    loadIndicadores();
  }, []);

  const loadIndicadores = async () => {
    try {
      setLoading(true);
      const res = await api.get('/estoque/indicadores/giro/', { params: filtros });
      setData(res.data);
    } catch (err) {
      toast.error('Erro ao carregar indicadores');
    } finally {
      setLoading(false);
    }
  };

  const handleRecalculate = async () => {
    setCalculating(true);
    try {
      const res = await api.post('/estoque/indicadores/recalcular-pontos/', null, { params: { dias_base: 90 } });
      toast.success(res.data.message);
      await loadIndicadores();
    } catch (err) {
      toast.error('Erro ao recalcular indicadores');
    } finally {
      setCalculating(false);
    }
  };

  const handleAcceptRecommendation = async (produtoId) => {
    try {
      await api.post(`/estoque/indicadores/aceitar-recomendacao/${produtoId}`);
      toast.success('Recomendação aplicada!');
      setData(prev => prev.map(p => p.id === produtoId ? { ...p, ponto_pedido: p.ponto_pedido_recomendado } : p));
    } catch (err) {
      toast.error('Erro ao aplicar recomendação');
    }
  };

  const getCoberturaStatus = (dias) => {
    if (dias === '∞') return { label: 'Sem Giro', variant: 'secondary' };
    if (dias <= 3) return { label: 'Crítica', variant: 'danger' };
    if (dias <= 7) return { label: 'Atenção', variant: 'warning' };
    return { label: 'Segura', variant: 'success' };
  };

  return (
    <div className="indicadores-page">
      <PageHeader
        title="Indicadores de Consumo"
        subtitle="Análise de giro, cobertura e sugestões de ponto de pedido inteligente"
        actions={
          <Button onClick={handleRecalculate} loading={calculating} variant="primary">
            ✨ Atualizar Inteligência
          </Button>
        }
      />

      <div className="indicadores-grid">
        <Card title="Giro e Cobertura de Estoque" icon="🔄">
          <div className="filter-bar" style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 250px' }}>
              <Input 
                placeholder="Buscar por nome, código ou barras..." 
                value={filtros.search} 
                onChange={e => setFiltros({ ...filtros, search: e.target.value })} 
                onKeyDown={e => e.key === 'Enter' && loadIndicadores()}
              />
            </div>
            <div style={{ flex: '1 1 200px' }}>
              <Select 
                options={fornOpts} 
                value={filtros.fornecedor_id} 
                onChange={e => setFiltros({ ...filtros, fornecedor_id: e.target.value })} 
              />
            </div>
            <div style={{ flex: '1 1 200px' }}>
              <Select 
                options={estOpts} 
                value={filtros.estoque_id} 
                onChange={e => setFiltros({ ...filtros, estoque_id: e.target.value })} 
              />
            </div>
            <Button variant="secondary" onClick={loadIndicadores}>Filtrar</Button>
          </div>

          <div className="gtc-table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Consumo Médio/Dia</th>
                  <th>Saldo Atual</th>
                  <th>Cobertura (Dias)</th>
                  <th>Status Cobertura</th>
                  <th>Ponto Pedido Atual</th>
                  <th>Recomendado</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="8" style={{ textAlign: 'center', padding: '40px' }}>Carregando dados analíticos...</td></tr>
                ) : data.length === 0 ? (
                  <tr><td colSpan="8" style={{ textAlign: 'center', padding: '40px' }}>Sem dados de consumo suficientes para análise.</td></tr>
                ) : (
                  data.map((item) => {
                    const status = getCoberturaStatus(item.cobertura_dias);
                    const hasBetterRec = item.ponto_pedido_recomendado > 0 && Math.abs(item.ponto_pedido_recomendado - item.ponto_pedido) > 0.1;

                    return (
                      <tr key={item.id}>
                        <td><strong>{item.nome}</strong></td>
                        <td>{item.consumo_diario} {item.unidade}/dia</td>
                        <td>{item.saldo_atual} {item.unidade}</td>
                        <td>{item.cobertura_dias}</td>
                        <td>
                          <Badge variant={status.variant}>{status.label}</Badge>
                        </td>
                        <td>{item.ponto_pedido}</td>
                        <td>
                          {item.ponto_pedido_recomendado > 0 ? (
                            <span className={hasBetterRec ? 'text-highlight-green' : ''}>
                              {item.ponto_pedido_recomendado.toFixed(2)}
                            </span>
                          ) : '—'}
                        </td>
                        <td>
                          {hasBetterRec && (
                            <Button size="sm" variant="ghost" onClick={() => handleAcceptRecommendation(item.id)}>
                              Aplicar
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
