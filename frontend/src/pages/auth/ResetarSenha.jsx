import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import Input from '@/components/Input/Input';
import Button from '@/components/Button/Button';
import '../auth/Login.css';

export default function ResetarSenha() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (novaSenha !== confirmarSenha) {
      setError('As senhas não coincidem.');
      return;
    }
    if (novaSenha.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, nova_senha: novaSenha });
      setSuccess(true);
      setTimeout(() => navigate('/login'), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Token inválido ou expirado.');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="login-card glass-surface animate-fadeInScale">
        <div className="login-glass-shine" />
        <div className="login-header">
          <div className="login-logo">
            <span className="login-logo-icon">◆</span>
            <h1 className="login-brand">GTC Software</h1>
          </div>
        </div>
        <div className="login-form" style={{ textAlign: 'center' }}>
          <p style={{ color: 'rgba(255,255,255,0.6)', marginBottom: '24px' }}>
            Link de recuperação inválido. Solicite um novo.
          </p>
          <Link to="/forgot-password">
            <Button variant="secondary" fullWidth>Solicitar Nova Recuperação</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="login-card glass-surface animate-fadeInScale">
      <div className="login-glass-shine" />

      <div className="login-header">
        <div className="login-logo">
          <span className="login-logo-icon">◆</span>
          <h1 className="login-brand">GTC Software</h1>
        </div>
        <p className="login-subtitle">Redefinir Senha</p>
      </div>

      {success ? (
        <div className="login-form" style={{ textAlign: 'center' }}>
          <div style={{
            fontSize: '48px', marginBottom: '16px',
            background: 'linear-gradient(135deg, var(--color-success), #059669)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>✓</div>
          <p style={{ color: 'var(--color-text-inverse)', fontWeight: 600, marginBottom: '8px' }}>
            Senha alterada com sucesso!
          </p>
          <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 'var(--text-sm)' }}>
            Redirecionando para o login...
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="login-form">
          {error && (
            <div className="login-error animate-fadeInDown">
              <span className="login-error-icon">⚠</span>
              {error}
            </div>
          )}

          <Input
            id="reset-nova"
            label="Nova Senha"
            type="password"
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            required
          />

          <Input
            id="reset-confirmar"
            label="Confirmar Nova Senha"
            type="password"
            value={confirmarSenha}
            onChange={(e) => setConfirmarSenha(e.target.value)}
            required
          />

          <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
            Redefinir Senha
          </Button>

          <Link to="/login" className="login-forgot">
            ← Voltar ao Login
          </Link>
        </form>
      )}

      <div className="login-footer">
        <span>© {new Date().getFullYear()} GTC Software</span>
      </div>
    </div>
  );
}
