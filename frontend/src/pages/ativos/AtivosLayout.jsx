import { Outlet, NavLink } from 'react-router-dom';
import './Ativos.css';

export default function AtivosLayout() {
  return (
    <div className="ativos-container animate-fadeIn">
      <div className="ativos-header">
        <h1 className="ativos-title">Gestão de Ativos</h1>
        <p className="ativos-subtitle">Controle de patrimônio, equipamentos e manutenções</p>
      </div>

      <div className="ativos-tabs">
        <NavLink 
          to="/ativos/gestao" 
          className={({ isActive }) => `ativos-tab ${isActive ? 'active' : ''}`}
        >
          Gestão de Ativos
        </NavLink>
        <NavLink 
          to="/ativos/manutencoes" 
          className={({ isActive }) => `ativos-tab ${isActive ? 'active' : ''}`}
        >
          Manutenções e Visitas
        </NavLink>
        <NavLink 
          to="/ativos/categorias" 
          className={({ isActive }) => `ativos-tab ${isActive ? 'active' : ''}`}
        >
          Categorias
        </NavLink>
        <NavLink 
          to="/ativos/tipos" 
          className={({ isActive }) => `ativos-tab ${isActive ? 'active' : ''}`}
        >
          Tipos de Aquisição
        </NavLink>
      </div>

      <div className="ativos-content">
        <Outlet />
      </div>
    </div>
  );
}
