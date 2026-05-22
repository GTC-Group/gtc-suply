import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/services/api';
import Input from '@/components/Input/Input';
import Button from '@/components/Button/Button';
import '../auth/Login.css';

export default function RecuperarSenha() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro ao enviar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-card glass-surface animate-fadeInScale">
      <div className="login-glass-shine" />

      <div className="login-header">
        <div className="login-logo">
          <span className="login-logo-icon">◆</span>
          <h1 className="login-brand">GTC Software</h1>
        </div>
        <p className="login-subtitle">Recuperação de Senha</p>
      </div>

      {sent ? (
        <div className="login-form" style={{ textAlign: 'center' }}>
          <div style={{
            fontSize: '48px', marginBottom: '16px',
            background: 'linear-gradient(135deg, var(--color-success), #059669)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>✓</div>
          <p style={{ color: 'var(--color-text-inverse)', marginBottom: '8px', fontWeight: 600 }}>
            E-mail enviado!
          </p>
          <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 'var(--text-sm)', marginBottom: '24px' }}>
            Se o e-mail estiver cadastrado, você receberá as instruções de recuperação.
          </p>
          <Link to="/login">
            <Button variant="secondary" fullWidth>Voltar ao Login</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="login-form">
          {error && (
            <div className="login-error animate-fadeInDown">
              <span className="login-error-icon">⚠</span>
              {error}
            </div>
          )}

          <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 'var(--text-sm)', marginBottom: '16px' }}>
            Informe o e-mail cadastrado e enviaremos as instruções para redefinir sua senha.
          </p>

          <Input
            id="recovery-email"
            label="E-mail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />

          <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
            Enviar Instruções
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
