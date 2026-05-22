import { useState, useEffect } from 'react';
import api from '@/services/api';
import { useToast } from '@/hooks/useToast';
import PageHeader from '@/components/PageHeader/PageHeader';
import StatsCard from '@/components/StatsCard/StatsCard';
import Badge from '@/components/Badge/Badge';
import Chart from '@/components/Chart/Chart';
import Button from '@/components/Button/Button';
import Modal from '@/components/Modal/Modal';
import './EstoqueDashboard.css';

export default function EstoqueDashboard() {
  const [stats, setStats] = useState(null);
  const [alertas, setAlertas] = useState([]);
  const [consumoData, setConsumoData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTransfer, setSelectedTransfer] = useState(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [statsRes, alertasRes, consumoRes] = await Promise.all([
        api.get('/estoque/dashboard/stats/'),
        api.get('/estoque/dashboard/alertas/'),
        api.get('/estoque/dashboard/consumo/', { params: { dias: 30 } }),
      ]);
      setStats(statsRes.data);
      setAlertas(alertasRes.data);
      setConsumoData(consumoRes.data);
    } catch {
      toast.error('Erro ao carregar dashboard');
    } finally {
      setLoading(false);
    }
  };

  const loadTransferDetails = async (movimentoId) => {
    try {
      const res = await api.get('/estoque/movimentacoes/', { params: { tipo: 'TRANSFERENCIA', status: 'PENDENTE', page_size: 100 } });
      const mov = res.data.items.find(m => m.id === movimentoId);
      if (mov) setSelectedTransfer(mov);
      else toast.error('Transferência não encontrada');
    } catch {
      toast.error('Erro ao buscar detalhes da transferência');
    }
  };

  const handleAcceptTransfer = async () => {
    setSaving(true);
    try {
      await api.post(`/estoque/movimentacoes/transferencia/${selectedTransfer.id}/aceitar/`);
      toast.success('Transferência concluída!');
      setSelectedTransfer(null);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erro ao aceitar transferência');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Dashboard do Estoque" subtitle="Visão geral do controle de estoque" />
        <div className="dashboard-stats-grid">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-card-solid" style={{ padding: '24px', height: 100 }}>
              <div className="skeleton" style={{ height: 24, width: '60%', marginBottom: 8 }} />
              <div className="skeleton" style={{ height: 16, width: '40%' }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <PageHeader title="Dashboard do Estoque" subtitle="Visão geral do controle de estoque" />

      {/* KPI Cards */}
      <div className="dashboard-stats-grid" style={{ marginBottom: 16 }}>
        <StatsCard icon="📦" label="Total de Produtos" value={stats?.total_produtos || 0} variant="default" />
        <StatsCard icon="⚠️" label="Abaixo do Ponto de Pedido" value={stats?.itens_abaixo_ponto_pedido || 0} variant="warning" />
        <StatsCard icon="📉" label="Perdas do Mês" value={stats?.perdas_mes || 0} variant="danger" />
        <StatsCard icon="🔄" label="Movimentações Hoje" value={stats?.movimentacoes_hoje || 0} variant="info" />
      </div>

      <div className="dashboard-stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <StatsCard icon="💰" label="Valor em Estoque" value={`R$ ${Number(stats?.valor_estoque_atual || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} variant="success" />
        <StatsCard icon="📥" label="Entradas Hoje" value={`R$ ${Number(stats?.entradas_hoje_valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} variant="primary" />
        <StatsCard icon="📤" label="Saídas Hoje" value={`R$ ${Number(stats?.saidas_hoje_valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} variant="danger" />
      </div>

      {/* Chart + Alerts Grid */}
      <div className="dashboard-grid-2col">
        {/* Consumption Chart */}
        <div className="dashboard-section glass-card-solid animate-fadeInUp stagger-2">
          <Chart
            data={consumoData}
            xKey="dia"
            yKey="total"
            type="bar"
            height={280}
            title="Consumo por Dia (Últimos 30 dias)"
          />
        </div>

        {/* Alerts */}
        <div className="dashboard-section glass-card-solid animate-fadeInUp stagger-3">
          <h4 className="dashboard-section-title">Alertas</h4>
          {alertas.length === 0 ? (
            <div className="dashboard-empty-alerts">
              <span className="dashboard-empty-icon">✓</span>
              <p>Nenhum alerta no momento</p>
            </div>
          ) : (
            <div className="dashboard-alerts-list">
              {alertas.map((alerta, i) => (
                <div key={i} className="dashboard-alert-item">
                  <Badge variant={alerta.severidade === 'alta' ? 'danger' : 'warning'}>
                    {alerta.severidade === 'alta' ? 'Crítico' : 'Atenção'}
                  </Badge>
                  <span className="dashboard-alert-text">
                    <strong>{alerta.produto_nome || 'Transferência'}</strong>
                    {alerta.tipo === 'saldo_critico' && ` — Saldo: ${alerta.valor} (${alerta.estoque_nome})`}
                    {alerta.tipo === 'vencimento' && ` — Vencendo em ${alerta.valor}`}
                    {alerta.tipo === 'transferencia' && ` — ${alerta.usuario_remetente} enviou para ${alerta.estoque_nome} (${new Date(alerta.data_transferencia).toLocaleDateString()})`}
                  </span>
                  {alerta.tipo === 'transferencia' && (
                    <div style={{ marginLeft: 'auto' }}>
                      <Button size="sm" onClick={() => loadTransferDetails(alerta.movimento_id)}>Avaliar</Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Accept Transfer Modal */}
      {selectedTransfer && (
        <Modal isOpen={!!selectedTransfer} onClose={() => setSelectedTransfer(null)}
          title="Avaliar Transferência Pendente" width="600px"
          footer={<><Button variant="ghost" onClick={() => setSelectedTransfer(null)}>Cancelar</Button><Button variant="success" onClick={handleAcceptTransfer} loading={saving}>Aceitar e Concluir</Button></>}>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p><strong>Origem:</strong> {selectedTransfer.estoque_origem_nome}</p>
            <p><strong>Destino:</strong> {selectedTransfer.estoque_destino_nome}</p>
            <p><strong>Usuário Solicitante:</strong> {selectedTransfer.usuario_nome}</p>
            <p><strong>Data:</strong> {new Date(selectedTransfer.data_movimento).toLocaleString('pt-BR')}</p>

            <h4 style={{ marginTop: '1rem' }}>Itens a serem recebidos:</h4>
            <table className="data-table" style={{ fontSize: '0.9rem' }}>
              <thead>
                <tr><th>Produto</th><th>Qtd</th><th>Lote</th></tr>
              </thead>
              <tbody>
                {selectedTransfer.itens?.map((item, idx) => (
                  <tr key={idx}>
                    <td>{item.produto_nome}</td>
                    <td>{item.quantidade}</td>
                    <td>{item.lote || 'UNICO'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Ao aceitar, os itens serão adicionados ao saldo do estoque de destino.</p>
          </div>
        </Modal>
      )}

    </div>
  );
}
