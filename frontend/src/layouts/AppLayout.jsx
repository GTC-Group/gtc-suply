import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import logoImg from '@/assets/logo.png';

import './AppLayout.css';

const MENU_ITEMS = [
  {
    section: 'Estoque',
    items: [
      { to: '/estoque/dashboard', label: 'Dashboard', icon: '📊', permission: 'estoque.dashboard.visualizar' },
      { to: '/estoque/produtos', label: 'Produtos', icon: '📦', permission: 'estoque.produtos.visualizar' },
      { to: '/estoque/estoques', label: 'Estoques Físicos', icon: '🏢', permission: 'estoque.estoques.visualizar' },
      { to: '/estoque/fornecedores', label: 'Fornecedores', icon: '🤝', permission: 'estoque.fornecedores.visualizar' },
      { to: '/estoque/unidades-medida', label: 'Unidades de Medida', icon: '📏', permission: 'estoque.unidades.visualizar' },
      { to: '/estoque/movimentacoes', label: 'Movimentações', icon: '🔄', permission: 'estoque.entrada.visualizar' },
      { to: '/estoque/relatorios', label: 'Relatórios', icon: '📋', permission: 'estoque.relatorios.visualizar' },
      { to: '/estoque/indicadores', label: 'Indicadores', icon: '✨', permission: 'estoque.relatorios.visualizar' },
    ],
  },
  {
    section: 'Ativos',
    items: [
      { to: '/ativos/gestao', label: 'Gestão de Ativos', icon: '💻', permission: 'estoque.produtos.visualizar' },
    ],
  },
  {
    section: 'Configurações',
    items: [
      { to: '/configuracoes/usuarios', label: 'Usuários', icon: '👥', permission: 'configuracoes.usuarios.visualizar' },
      { to: '/configuracoes/grupos-acesso', label: 'Grupos de Acesso', icon: '🔐', permission: 'configuracoes.grupos.visualizar' },
      { to: '/configuracoes/gerais', label: 'Gerais', icon: '⚙️', permission: 'configuracoes.usuarios.visualizar' },
    ],
  },
];

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuth();
  const { can, isMaster } = usePermissions();
  const navigate = useNavigate();

  return (
    <div className={`app-layout ${collapsed ? 'sidebar-collapsed' : ''}`}>
      {/* ── Sidebar ────────────────────────────────────────── */}
      <aside className="sidebar glass-sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo" onClick={() => navigate('/')}>
            <div className="sidebar-logo-icon" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img src={logoImg} alt="GTC Software Logo" style={{ width: '35px', height: 'auto', display: 'block' }} />
            </div>
            <span className="sidebar-logo-text">Software</span>
          </div>
          <button className="sidebar-toggle" onClick={() => setCollapsed(!collapsed)} aria-label="Toggle sidebar">
            {collapsed ? '→' : '←'}
          </button>
        </div>

        <nav className="sidebar-nav">
          {MENU_ITEMS.map((section) => {
            const visibleItems = section.items.filter((item) => can(item.permission));
            if (visibleItems.length === 0) return null;
            return (
              <div key={section.section} className="sidebar-section">
                <span className="sidebar-section-title">{section.section}</span>
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) => `sidebar-link ${isActive ? 'sidebar-link-active' : ''}`}
                    title={item.label}
                  >
                    <span className="sidebar-link-icon">{item.icon}</span>
                    {!collapsed && <span className="sidebar-link-label">{item.label}</span>}
                  </NavLink>
                ))}
              </div>
            );
          })}

          {isMaster() && (
            <div className="sidebar-section">
              {!collapsed && <span className="sidebar-section-title">Master</span>}
              <NavLink to="/configuracoes/master-painel"
                className={({ isActive }) => `sidebar-link ${isActive ? 'sidebar-link-active' : ''}`}>
                <span className="sidebar-link-icon">⚙️</span>
                {!collapsed && <span className="sidebar-link-label">Painel Master</span>}
              </NavLink>
            </div>
          )}
        </nav>

        <div className="sidebar-footer">
          <NavLink to="/perfil" className="sidebar-user" title="Meu Perfil">
            <div className="sidebar-user-avatar">
              {user?.foto_perfil_url
                ? <img src={user.foto_perfil_url} alt="" />
                : <span>{user?.nome?.charAt(0)?.toUpperCase() || '?'}</span>
              }
            </div>
            {!collapsed && (
              <div className="sidebar-user-info">
                <span className="sidebar-user-name">{user?.nome}</span>
                <span className="sidebar-user-role">{user?.role}</span>
              </div>
            )}
          </NavLink>
          <button className="sidebar-logout" onClick={logout} title="Sair">
            ⏻
          </button>
        </div>
      </aside>

      {/* ── Main Content ──────────────────────────────────── */}
      <main className="app-main">
        <div className="app-content page-enter">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
