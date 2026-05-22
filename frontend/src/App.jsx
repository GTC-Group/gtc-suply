import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import ToastContainer from '@/components/Toast/Toast';
import ProtectedRoute from '@/routes/ProtectedRoute';
import AuthLayout from '@/layouts/AuthLayout';
import AppLayout from '@/layouts/AppLayout';

// Pages
import Login from '@/pages/auth/Login';
import RecuperarSenha from '@/pages/auth/RecuperarSenha';
import ResetarSenha from '@/pages/auth/ResetarSenha';
import Perfil from '@/pages/perfil/Perfil';
import Usuarios from '@/pages/configuracoes/usuarios/Usuarios';
import GruposAcesso from '@/pages/configuracoes/grupos-acesso/GruposAcesso';
import MasterPainel from '@/pages/configuracoes/master-painel/MasterPainel';
import ConfiguracoesGerais from '@/pages/configuracoes/gerais/ConfiguracoesGerais';
import EstoqueDashboard from '@/pages/estoque/dashboard/EstoqueDashboard';
import Indicadores from '@/pages/estoque/indicadores/Indicadores';
import Produtos from '@/pages/estoque/produtos/Produtos';
import Estoques from '@/pages/estoque/estoques/Estoques';
import Fornecedores from '@/pages/estoque/fornecedores/Fornecedores';
import UnidadesMedida from '@/pages/estoque/unidades-medida/UnidadesMedida';
import Movimentacoes from '@/pages/estoque/movimentacoes/Movimentacoes';
import Relatorios from '@/pages/estoque/relatorios/Relatorios';

// Ativos
import AtivosLayout from '@/pages/ativos/AtivosLayout';
import CategoriasAtivos from '@/pages/ativos/CategoriasAtivos';
import TiposAquisicao from '@/pages/ativos/TiposAquisicao';
import GestaoAtivos from '@/pages/ativos/GestaoAtivos';
import Manutencoes from '@/pages/ativos/Manutencoes';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <ToastContainer />
          <Routes>
            {/* Auth routes */}
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<Login />} />
              <Route path="/forgot-password" element={<RecuperarSenha />} />
              <Route path="/reset-password" element={<ResetarSenha />} />
            </Route>

            {/* Protected app routes */}
            <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
              <Route path="/" element={<Navigate to="/estoque/dashboard" replace />} />
              <Route path="/perfil" element={<Perfil />} />
              <Route path="/configuracoes/usuarios" element={<Usuarios />} />
              <Route path="/configuracoes/grupos-acesso" element={<GruposAcesso />} />
              <Route path="/configuracoes/master-painel" element={<MasterPainel />} />
              <Route path="/configuracoes/gerais" element={<ConfiguracoesGerais />} />
              <Route path="/estoque/dashboard" element={<EstoqueDashboard />} />
              <Route path="/estoque/indicadores" element={<Indicadores />} />
              <Route path="/estoque/produtos" element={<Produtos />} />
              <Route path="/estoque/estoques" element={<Estoques />} />
              <Route path="/estoque/fornecedores" element={<Fornecedores />} />
              <Route path="/estoque/unidades-medida" element={<UnidadesMedida />} />
              <Route path="/estoque/movimentacoes" element={<Movimentacoes />} />
              <Route path="/estoque/relatorios" element={<Relatorios />} />

              {/* Ativos routes */}
              <Route path="/ativos" element={<AtivosLayout />}>
                <Route index element={<Navigate to="gestao" replace />} />
                <Route path="gestao" element={<GestaoAtivos />} />
                <Route path="manutencoes" element={<Manutencoes />} />
                <Route path="categorias" element={<CategoriasAtivos />} />
                <Route path="tipos" element={<TiposAquisicao />} />
              </Route>
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
