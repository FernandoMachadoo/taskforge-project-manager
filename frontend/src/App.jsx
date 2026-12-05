import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { ProjectsProvider } from './context/ProjectsContext.jsx';
import Login from './pages/Login.jsx';

// Cada área em seu próprio pacote: a página inicial não baixa o quadro nem os relatórios
const Board = lazy(() => import('./pages/Board.jsx'));
const Landing = lazy(() => import('./pages/Landing.jsx'));
const Layout = lazy(() => import('./components/Layout.jsx'));
const MyWeek = lazy(() => import('./pages/MyWeek.jsx'));
const Reports = lazy(() => import('./pages/Reports.jsx'));
const Team = lazy(() => import('./pages/Team.jsx'));

function Splash() {
  return (
    <p className="splash" role="status">
      Carregando…
    </p>
  );
}

const TITLES = {
  '/': 'TaskForge · Do pedido à entrega',
  '/login': 'Entrar · TaskForge',
  '/app': 'Quadro · TaskForge',
  '/app/semana': 'Minha semana · TaskForge',
  '/app/relatorios': 'Relatórios · TaskForge',
  '/app/equipe': 'Equipe · TaskForge',
};

function RouteTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = TITLES[pathname.replace(/(.)\/+$/, '$1')] ?? 'TaskForge';
  }, [pathname]);
  return null;
}

function RequireAuth() {
  const { user, loading, sessionError, restore, logout } = useAuth();
  if (user) return <Outlet />;
  if (loading) return <Splash />;
  if (sessionError) {
    return (
      <main className="splash" role="alert">
        <p>{sessionError}</p>
        <div className="splash__actions">
          <button type="button" className="btn btn--primary" onClick={restore}>
            Tentar novamente
          </button>
          <button type="button" className="btn" onClick={logout}>
            Sair
          </button>
        </div>
      </main>
    );
  }
  return <Navigate to="/login" replace />;
}

function RequireRole({ roles }) {
  const { user } = useAuth();
  return roles.includes(user.role) ? <Outlet /> : <Navigate to="/app" replace />;
}

export default function App() {
  return (
    <Suspense fallback={<Splash />}>
      <RouteTitle />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route element={<RequireAuth />}>
          <Route
            element={
              <ProjectsProvider>
                <Layout />
              </ProjectsProvider>
            }
          >
            <Route path="/app" element={<Board />} />
            <Route path="/app/semana" element={<MyWeek />} />
            <Route element={<RequireRole roles={['ADMIN', 'MANAGER']} />}>
              <Route path="/app/relatorios" element={<Reports />} />
            </Route>
            <Route element={<RequireRole roles={['ADMIN']} />}>
              <Route path="/app/equipe" element={<Team />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
