import { useState, useEffect } from 'react';
import api from '@/services/api';
import { useToast } from '@/hooks/useToast';
import PageHeader from '@/components/PageHeader/PageHeader';
import Input from '@/components/Input/Input';
import Button from '@/components/Button/Button';
import Card from '@/components/Card/Card';
import './ConfiguracoesGerais.css';

export default function ConfiguracoesGerais() {
  const [config, setConfig] = useState({ lead_time_padrao: 7 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    try {
      const res = await api.get('/tenant/config/');
      setConfig(res.data);
    } catch (err) {
      toast.error('Erro ao carregar configurações');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/tenant/config/', config);
      toast.success('Configurações salvas com sucesso!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erro ao salvar configurações');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="loading-container">Carregando...</div>;

  return (
    <div className="config-gerais-page">
      <PageHeader 
        title="Configurações Gerais" 
        subtitle="Gerencie as regras de negócio e parâmetros globais da clínica" 
      />

      <div className="config-grid">
        <Card title="Parâmetros de Estoque" icon="⚙️">
          <form onSubmit={handleSave} className="config-form">
            <div className="config-section">
              <h4>Reposição e Inteligência</h4>
              <p className="config-description">
                Estes valores são usados pelo motor de cálculos para sugerir o Ponto de Pedido ideal.
              </p>
              
              <div className="config-field-group">
                <Input
                  label="Tempo de Reposição Padrão (Lead Time)"
                  type="number"
                  value={config.lead_time_padrao}
                  onChange={(e) => setConfig({ ...config, lead_time_padrao: parseInt(e.target.value) })}
                  helperText="Quantidade média de dias que os fornecedores levam para entregar após o pedido."
                  min="1"
                  max="90"
                />
              </div>
            </div>

            <div className="config-footer">
              <Button type="submit" loading={saving}>
                Salvar Alterações
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
