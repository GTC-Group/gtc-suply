import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import Input from '@/components/Input/Input';
import Button from '@/components/Button/Button';
import logoImg from '@/assets/logo.png';
import './Login.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, senha);
      navigate('/');
    } catch (err) {
      const msg = err.response?.data?.detail || 'Erro ao fazer login. Tente novamente.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container animate-fadeInScale">
      {/* Header sobreposto no meio */}
      <div className="login-header-overlay">
        <div className="login-logo">
          <img src={logoImg} alt="GTC Software Logo" />
        </div>
      </div>

      <div className="login-form-side">
        <div className="login-header-title">
          <h1 className="login-brand">GTC Sys.</h1>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          {error && (
            <div className="login-error animate-fadeInDown">
              <span className="login-error-icon">⚠</span>
              {error}
            </div>
          )}

          <Input
            id="login-email"
            label="E-mail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />

          <Input
            id="login-senha"
            label="Senha"
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
            autoComplete="current-password"
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={loading}
          >
            Entrar
          </Button>

          <a href="/forgot-password" className="login-forgot">
            Esqueci minha senha
          </a>
        </form>

        <div className="login-footer">
          <span>© {new Date().getFullYear()} GTC Software</span>
        </div>
      </div>

      <div className="login-image-side">
        {/* A imagem é controlada via CSS na classe login-image-side */}
      </div>
    </div>
  );
}
