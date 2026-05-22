import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import api from '@/services/api';
import PageHeader from '@/components/PageHeader/PageHeader';
import Input from '@/components/Input/Input';
import Button from '@/components/Button/Button';
import './Perfil.css';

export default function Perfil() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [nome, setNome] = useState('');
  const [saving, setSaving] = useState(false);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  useEffect(() => { if (user) setNome(user.nome); }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/profile', { nome });
      await refreshUser();
      toast.success('Perfil atualizado com sucesso!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erro ao salvar perfil');
    } finally { setSaving(false); }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (novaSenha !== confirmarSenha) {
      toast.error('Senhas não coincidem');
      return;
    }
    setChangingPw(true);
    try {
      await api.put('/profile/password', { senha_atual: senhaAtual, nova_senha: novaSenha, confirmar_senha: confirmarSenha });
      toast.success('Senha alterada com sucesso!');
      setSenhaAtual(''); setNovaSenha(''); setConfirmarSenha('');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erro ao alterar senha');
    } finally { setChangingPw(false); }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      await api.post('/profile/avatar/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      await refreshUser();
      toast.success('Foto atualizada!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erro ao enviar foto');
    }
  };

  return (
    <div className="perfil-page">
      <PageHeader title="Meu Perfil" subtitle="Gerencie suas informações pessoais" />

      <div className="perfil-grid">
        {/* Avatar */}
        <div className="perfil-card glass-card-solid animate-fadeInUp">
          <div className="perfil-avatar-section">
            <div className="perfil-avatar">
              {user?.foto_perfil_url
                ? <img src={user.foto_perfil_url} alt="Avatar" />
                : <span className="perfil-avatar-letter">{user?.nome?.charAt(0)?.toUpperCase()}</span>}
            </div>
            <label className="perfil-avatar-upload">
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatarUpload} hidden />
              <Button variant="secondary" size="sm">Alterar foto</Button>
            </label>
            <p className="text-xs text-muted" style={{ marginTop: 8 }}>JPG, PNG ou WebP. Máx 2MB.</p>
          </div>
        </div>

        {/* Profile Info */}
        <div className="perfil-card glass-card-solid animate-fadeInUp stagger-2">
          <h3>Informações Pessoais</h3>
          <form onSubmit={handleSaveProfile} className="perfil-form">
            <Input id="perfil-nome" label="Nome completo" value={nome} onChange={(e) => setNome(e.target.value)} />
            <Input id="perfil-email" label="E-mail" value={user?.email || ''} disabled />
            <div className="perfil-form-actions">
              <Button type="submit" loading={saving}>Salvar Alterações</Button>
            </div>
          </form>
        </div>

        {/* Change Password */}
        <div className="perfil-card glass-card-solid animate-fadeInUp stagger-4">
          <h3>Alterar Senha</h3>
          <form onSubmit={handleChangePassword} className="perfil-form">
            <Input id="pw-atual" label="Senha atual" type="password" value={senhaAtual} onChange={(e) => setSenhaAtual(e.target.value)} required />
            <Input id="pw-nova" label="Nova senha" type="password" value={novaSenha} onChange={(e) => setNovaSenha(e.target.value)} required />
            <Input id="pw-confirmar" label="Confirmar nova senha" type="password" value={confirmarSenha} onChange={(e) => setConfirmarSenha(e.target.value)} required />
            <div className="perfil-form-actions">
              <Button type="submit" variant="secondary" loading={changingPw}>Alterar Senha</Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
