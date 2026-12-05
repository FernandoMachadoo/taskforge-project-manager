import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, CalendarDays, CheckSquare, CornerDownLeft, FolderPlus, Kanban, LogOut, Moon, Plus, Search, Sun, Users } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { api } from '../lib/api.js';
import { useDialog } from '../lib/dialog.js';

const TASK_RESULTS = 6;

function PaletteDialog({ onClose, children }) {
  const ref = useDialog(onClose);
  return (
    <div className="palette" ref={ref} role="dialog" aria-modal="true" aria-label="Paleta de comandos">
      {children}
    </div>
  );
}

export default function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { user, canManage, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [query, setQuery] = useState('');
  const [tasks, setTasks] = useState([]);
  const [active, setActive] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const list = useRef(null);

  // Limpa ao fechar: ao reabrir, a busca anterior não reaparece nem disputa com o que for digitado
  useEffect(() => {
    if (!open) {
      setQuery('');
      setActive(0);
      return;
    }
    setLoadFailed(false);
    api('/api/tasks')
      .then(setTasks)
      .catch(() => setLoadFailed(true));
  }, [open]);

  const commands = useMemo(() => {
    const term = query.trim().toLowerCase();
    const actions = [
      { id: 'board', group: 'Ir para', label: 'Quadro', icon: Kanban, run: () => navigate('/app') },
      { id: 'week', group: 'Ir para', label: 'Minha semana', icon: CalendarDays, run: () => navigate('/app/semana') },
      ...(canManage ? [{ id: 'reports', group: 'Ir para', label: 'Relatórios', icon: BarChart3, run: () => navigate('/app/relatorios') }] : []),
      ...(user.role === 'ADMIN' ? [{ id: 'team', group: 'Ir para', label: 'Equipe', icon: Users, run: () => navigate('/app/equipe') }] : []),
      ...(canManage
        ? [
            { id: 'new', group: 'Ações', label: 'Nova tarefa', icon: Plus, run: () => navigate('/app?nova=1') },
            { id: 'new-project', group: 'Ações', label: 'Novo projeto', icon: FolderPlus, run: () => navigate('/app?novoProjeto=1') },
          ]
        : []),
      { id: 'theme', group: 'Ações', label: theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro', icon: theme === 'dark' ? Sun : Moon, run: toggle },
      { id: 'logout', group: 'Ações', label: 'Sair da conta', icon: LogOut, run: logout },
    ].filter((command) => command.label.toLowerCase().includes(term));

    const matches = term
      ? tasks
          .filter((task) => task.title.toLowerCase().includes(term))
          .slice(0, TASK_RESULTS)
          .map((task) => ({
            id: `task-${task.id}`,
            group: 'Tarefas',
            label: task.title,
            hint: task.projectName,
            icon: CheckSquare,
            run: () => navigate(`/app?tarefa=${task.id}`),
          }))
      : [];
    return [...matches, ...actions];
  }, [query, tasks, canManage, user.role, theme, toggle, logout, navigate]);

  // Comandos do mesmo grupo são vizinhos; o índice continua o da lista inteira
  const groups = commands.reduce((result, command, index) => {
    let group = result[result.length - 1];
    if (group?.name !== command.group) {
      group = { id: result.length, name: command.group, items: [] };
      result.push(group);
    }
    group.items.push({ command, index });
    return result;
  }, []);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  function execute(command) {
    if (!command) return;
    // Quem navega segue para a página: com o foco já no conteúdo, o fechamento não o devolve a quem abriu a paleta
    if (command.group === 'Ir para') document.getElementById('conteudo')?.focus({ preventScroll: true });
    onClose();
    command.run();
  }

  function handleKey(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((current) => (current + 1) % Math.max(commands.length, 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => (current - 1 + commands.length) % Math.max(commands.length, 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      execute(commands[active]);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <PaletteDialog onClose={onClose}>
          <motion.div className="modal__backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            className="palette__card"
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -6 }}
            transition={{ type: 'spring', stiffness: 520, damping: 36 }}
          >
            <div className="palette__search">
              <Search size={16} />
              <input
                data-autofocus
                role="combobox"
                aria-expanded="true"
                aria-autocomplete="list"
                aria-controls="paleta-resultados"
                aria-activedescendant={commands[active] ? `paleta-${commands[active].id}` : undefined}
                autoComplete="off"
                placeholder="Buscar tarefa ou ação"
                aria-label="Buscar comando"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleKey}
              />
              <kbd>Esc</kbd>
            </div>
            <div ref={list} id="paleta-resultados" className="palette__list" role="listbox" aria-label="Resultados">
              {groups.map((group) => (
                <div key={group.name} role="group" aria-labelledby={`paleta-grupo-${group.id}`}>
                  <p className="palette__group" id={`paleta-grupo-${group.id}`} aria-hidden="true">
                    {group.name}
                  </p>
                  {group.items.map(({ command, index }) => {
                    const Icon = command.icon;
                    return (
                      <button
                        key={command.id}
                        type="button"
                        id={`paleta-${command.id}`}
                        role="option"
                        aria-selected={index === active}
                        tabIndex={-1}
                        className={`palette__item ${index === active ? 'is-active' : ''}`}
                        onMouseMove={() => setActive(index)}
                        onClick={() => execute(command)}
                      >
                        <Icon size={16} aria-hidden="true" />
                        <span className="palette__label">{command.label}</span>
                        {command.hint && <span className="muted palette__hint">{command.hint}</span>}
                        {index === active && <CornerDownLeft size={14} className="palette__enter" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            <div role="status">
              {commands.length === 0 && <p className="palette__empty">Nada encontrado para “{query}”.</p>}
              {loadFailed && <p className="palette__note">Não foi possível carregar as tarefas. Feche e abra para tentar de novo.</p>}
            </div>
          </motion.div>
        </PaletteDialog>
      )}
    </AnimatePresence>
  );
}
