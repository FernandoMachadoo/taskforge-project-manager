import { motion } from 'framer-motion';
import { BarChart3, CalendarDays, Kanban, LogOut, Moon, Plus, Search, Sun, Users } from 'lucide-react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useOutlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useProjects } from '../context/ProjectsContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { usePopover } from '../lib/dialog.js';
import { hueFor, ROLE_LABELS } from '../lib/labels.js';
import CommandPalette from './CommandPalette.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';
import Notifications from './Notifications.jsx';
import { SkipLink } from './states.jsx';
import { Avatar, Logo, Skeleton } from './ui.jsx';

/** Conta no celular, onde a barra lateral não aparece. */
function AccountMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const { container, trigger } = usePopover(open, setOpen);

  return (
    <div className="account" ref={container}>
      <button ref={trigger} type="button" className="icon-btn" aria-label="Sua conta" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Avatar name={user.name} size={26} />
      </button>
      {open && (
        <div className="account__panel">
          <strong>{user.name}</strong>
          <small className="muted">{ROLE_LABELS[user.role]}</small>
          <button type="button" className="btn btn--block" onClick={onLogout}>
            <LogOut size={14} aria-hidden="true" />
            Sair
          </button>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, canManage, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const location = useLocation();
  const outlet = useOutlet();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { projects, error: projectsError, reload: reloadProjects } = useProjects();
  const main = useRef(null);
  const lastPath = useRef(location.pathname);
  const filteredProject = location.pathname === '/app' ? new URLSearchParams(location.search).get('projeto') : null;

  const items = [
    { to: '/app', label: 'Quadro', icon: Kanban, end: true },
    { to: '/app/semana', label: 'Minha semana', icon: CalendarDays },
    ...(canManage ? [{ to: '/app/relatorios', label: 'Relatórios', icon: BarChart3 }] : []),
    ...(user.role === 'ADMIN' ? [{ to: '/app/equipe', label: 'Equipe', icon: Users }] : []),
  ];

  // Quem entra pelo rodapé da página inicial não deve cair no meio da tela seguinte
  useEffect(() => {
    window.scrollTo(0, 0);
    if (lastPath.current === location.pathname) return;
    lastPath.current = location.pathname;
    // Leitores de tela passam a ler a página nova; um diálogo aberto continua com o foco
    if (!document.querySelector('[aria-modal="true"]')) main.current.focus({ preventScroll: true });
  }, [location.pathname]);

  useEffect(() => {
    const openPalette = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((current) => !current);
      }
    };
    document.addEventListener('keydown', openPalette);
    return () => document.removeEventListener('keydown', openPalette);
  }, []);

  return (
    <div className="shell">
      <SkipLink />
      <aside className="sidebar">
        <Link to="/" className="sidebar__brand" aria-label="Página inicial do TaskForge">
          <Logo />
        </Link>

        <button type="button" className="sidebar__search" onClick={() => setPaletteOpen(true)}>
          <Search size={15} />
          Buscar
          <kbd>Ctrl K</kbd>
        </button>

        <nav className="sidebar__nav" aria-label="Principal">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              {({ isActive }) => (
                <span className={`nav-item ${isActive ? 'is-active' : ''}`}>
                  {isActive && <motion.span layoutId="nav-pill" className="nav-item__pill" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />}
                  <Icon size={16} />
                  <span>{label}</span>
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__projects">
          <div className="sidebar__projects-head">
            <p>Projetos</p>
            {canManage && projects && (
              <Link to="/app?novoProjeto=1" className="icon-btn icon-btn--small" aria-label="Novo projeto" title="Novo projeto">
                <Plus size={14} />
              </Link>
            )}
          </div>
          {!projects && !projectsError && (
            <div className="sidebar__loading">
              <Skeleton height={14} width="80%" />
              <Skeleton height={14} width="60%" />
            </div>
          )}
          {!projects && projectsError && (
            <p>
              Lista indisponível.{' '}
              <button type="button" className="link" onClick={reloadProjects}>
                Recarregar
              </button>
            </p>
          )}
          {projects?.length === 0 && <p>Nenhum projeto ainda.</p>}
          {projects?.map((project) => {
            const selected = filteredProject === String(project.id);
            return (
              <Link key={project.id} to={`/app?projeto=${project.id}`} className={`project-link ${selected ? 'is-active' : ''}`} aria-current={selected ? 'true' : undefined}>
                <span className="project-dot" style={{ background: `hsl(${hueFor(project.name)} 62% 56%)` }} />
                {project.name}
              </Link>
            );
          })}
        </div>

        <div className="sidebar__user">
          <Avatar name={user.name} size={30} />
          <span className="sidebar__who">
            <strong>{user.name}</strong>
            <small>{ROLE_LABELS[user.role]}</small>
          </span>
          <button type="button" className="icon-btn icon-btn--small" onClick={logout} aria-label="Sair" title="Sair">
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <span className="topbar__logo">
            <Logo />
          </span>
          <button type="button" className="icon-btn topbar__search" onClick={() => setPaletteOpen(true)} aria-label="Buscar">
            <Search size={17} />
          </button>
          <Notifications />
          <button type="button" className="icon-btn" onClick={toggle} aria-label={theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}>
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <AccountMenu user={user} onLogout={logout} />
        </header>

        <main className="main" id="conteudo" tabIndex={-1} ref={main}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          >
            <ErrorBoundary resetKey={location.pathname}>
              <Suspense fallback={<Skeleton height={220} radius={12} />}>{outlet}</Suspense>
            </ErrorBoundary>
          </motion.div>
        </main>
      </div>

      <nav className="tabbar" aria-label="Principal">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'is-active' : '')}>
            <Icon size={19} />
            {label}
          </NavLink>
        ))}
      </nav>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
