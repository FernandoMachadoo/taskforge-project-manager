import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FolderPlus, Plus, Search, SearchX, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useSearchParams } from 'react-router-dom';
import NewTaskDialog from '../components/NewTaskDialog.jsx';
import { EmptyState, LoadError } from '../components/states.jsx';
import ProjectDialog from '../components/ProjectDialog.jsx';
import TaskCard, { TaskCardBody } from '../components/TaskCard.jsx';
import TaskPanel from '../components/TaskPanel.jsx';
import { Avatar, ConfirmDialog, Skeleton } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useProjects } from '../context/ProjectsContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { dragAccessibility } from '../lib/a11y.js';
import { api } from '../lib/api.js';
import { boardCollision, columnCoordinates } from '../lib/dnd.js';
import { COLUMNS, STATUS_LABELS } from '../lib/labels.js';

function Column({ column, tasks, canMove, onOpen, onQuickAdd, canCreate }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.status });
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  // O título só é limpo depois que a API confirma: uma falha não perde o que foi digitado
  async function submit(event) {
    event.preventDefault();
    if (busy.current) return;
    const value = title.trim();
    if (!value) {
      setAdding(false);
      return;
    }
    busy.current = true;
    setSaving(true);
    if (await onQuickAdd(value, column.status)) setTitle('');
    busy.current = false;
    setSaving(false);
  }

  return (
    <section ref={setNodeRef} className={`column ${isOver ? 'is-over' : ''}`} aria-label={column.label}>
      <header className="column__head">
        <span className={`status-ring status-ring--${column.status.toLowerCase()}`} aria-hidden="true" />
        <h2>{column.label}</h2>
        <span className="column__count">{tasks.length}</span>
      </header>

      <div className="column__cards">
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} draggable={canMove(task)} onOpen={onOpen} />
        ))}
        {tasks.length === 0 && <p className="column__empty">Nenhuma tarefa</p>}
      </div>

      {canCreate &&
        (adding ? (
          <form className="quick-add" onSubmit={submit}>
              <input
              // Foco pedido pelo próprio usuário ao clicar em "Adicionar"
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              aria-label={`Nova tarefa em ${column.label}`}
              placeholder="Título da tarefa"
              value={title}
              maxLength={160}
              readOnly={saving}
              aria-busy={saving}
              onChange={(event) => setTitle(event.target.value)}
              onBlur={() => !title && setAdding(false)}
              onKeyDown={(event) => event.key === 'Escape' && setAdding(false)}
            />
          </form>
        ) : (
          <button type="button" className="column__add" onClick={() => setAdding(true)}>
            <Plus size={14} />
            Adicionar
          </button>
        ))}
    </section>
  );
}

function BoardSkeleton() {
  return (
    <div className="board" role="status" aria-label="Carregando quadro">
      {COLUMNS.map((column) => (
        <div key={column.status} className="column">
          <Skeleton height={18} width="50%" />
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} height={92} radius={10} />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function Board() {
  const { user, canManage } = useAuth();
  const notify = useToast();
  const reducedMotion = useReducedMotion();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { projects, error: projectsError, reload: reloadProjects, remove: removeProject } = useProjects();
  const [tasks, setTasks] = useState(null);
  const [users, setUsers] = useState([]);
  const [assignee, setAssignee] = useState(null);
  const [search, setSearch] = useState('');
  const [dragging, setDragging] = useState(null);
  const [tasksError, setTasksError] = useState('');
  const [usersError, setUsersError] = useState('');
  const [confirmingProject, setConfirmingProject] = useState(null);
  const latestLoad = useRef(0);

  const projectId = params.get('projeto') ?? '';
  const openTaskId = Number(params.get('tarefa')) || null;
  const creating = params.get('nova') === '1';
  const creatingProject = params.get('novoProjeto') === '1';
  const refresh = location.state?.refresh;
  const loaded = tasks !== null;
  const selectedProject = projects?.find((project) => project.id === Number(projectId));
  const hasProjects = Boolean(projects?.length);
  const error = tasksError || projectsError || usersError;

  // No toque o arrasto exige segurar o cartão, para o deslizar do dedo continuar rolando a tela
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnCoordinates }),
  );

  const load = useCallback(async () => {
    const current = ++latestLoad.current;
    try {
      const list = await api('/api/tasks');
      // Uma resposta antiga não sobrescreve outra mais nova
      if (current === latestLoad.current) {
        setTasks(list);
        setTasksError('');
      }
      return list;
    } catch (err) {
      if (current === latestLoad.current) setTasksError(err.message);
      return null;
    }
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      setUsers(await api('/api/users'));
      setUsersError('');
    } catch (err) {
      setUsersError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
    loadUsers();
  }, [load, loadUsers]);

  function retry() {
    load();
    loadUsers();
    reloadProjects();
  }

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (tasks ?? []).filter(
      (task) =>
        (!projectId || task.projectId === Number(projectId)) &&
        (!assignee || task.assignee?.id === assignee) &&
        (!term || task.title.toLowerCase().includes(term)),
    );
  }, [tasks, projectId, assignee, search]);

  const columns = useMemo(() => COLUMNS.map((column) => ({ ...column, tasks: visible.filter((task) => task.status === column.status) })), [visible]);
  const openTask = tasks?.find((task) => task.id === openTaskId);

  const canMove = (task) => canManage || task.assignee?.id === user.id;

  // Correções automáticas da URL usam { replace: true } para não empilhar histórico
  const setQuery = useCallback(
    (changes, options) => {
      setParams((current) => {
        const next = new URLSearchParams(current);
        for (const [name, value] of Object.entries(changes)) {
          if (value) next.set(name, value);
          else next.delete(name);
        }
        return next;
      }, options);
    },
    [setParams],
  );

  // Valores da renderização atual, para quem só responde depois (setParams parte da URL de quando foi criado)
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const latest = useRef({});
  latest.current = { tasks, openTaskId, setQuery };

  // Link direto (notificação, busca, atividade): se a tarefa ainda não está na lista, ou veio de uma notificação, busca de novo.
  // Reage só à mudança do link; alterações na lista não disparam outra busca.
  useEffect(() => {
    if (!openTaskId || !loaded) return;
    if (!refresh && latest.current.tasks.some((task) => task.id === openTaskId)) return;
    load().then((list) => {
      // O link pode ter mudado enquanto a resposta vinha
      if (mounted.current && list && latest.current.openTaskId === openTaskId && !list.some((task) => task.id === openTaskId)) {
        notify('Essa tarefa não existe mais.', 'error');
        latest.current.setQuery({ tarefa: null }, { replace: true });
      }
    });
  }, [openTaskId, refresh, loaded, load, notify]);

  // Filtro apontando para um projeto que não existe mais
  useEffect(() => {
    if (projects && projectId && !selectedProject) setQuery({ projeto: null }, { replace: true });
  }, [projects, projectId, selectedProject, setQuery]);

  async function handleDragEnd({ active, over, activatorEvent }) {
    setDragging(null);
    const task = active.data.current?.task;
    const status = over?.id;
    if (!task) return;
    const byKeyboard = activatorEvent instanceof KeyboardEvent;
    // O cartão é recriado na coluna nova: devolve o foco a quem usa o teclado
    const refocus = () => byKeyboard && setTimeout(() => document.querySelector(`[data-task-id="${task.id}"]`)?.focus(), 250);
    if (!status || task.status === status) {
      refocus();
      return;
    }

    // Atualiza na hora e desfaz se a API recusar
    const apply = (value) => setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, status: value } : item)));
    latestLoad.current += 1;
    apply(status);
    refocus();
    try {
      await api(`/api/tasks/${task.id}/status`, { method: 'PATCH', body: { status } });
      notify(`Movida para ${STATUS_LABELS[status]}`);
    } catch (err) {
      apply(task.status);
      refocus();
      notify(err.message, 'error');
    }
    load();
  }

  async function quickAdd(title, status) {
    const target = selectedProject?.id ?? projects?.[0]?.id;
    if (!target) {
      notify('Crie um projeto antes de adicionar tarefas.', 'error');
      return false;
    }
    let task;
    try {
      task = await api('/api/tasks', { method: 'POST', body: { title, projectId: target, priority: 'MEDIUM' } });
    } catch (err) {
      notify(err.message, 'error');
      return false;
    }
    // A tarefa já existe: falhar ao mover não pode levar a criá-la de novo
    if (status !== 'TODO') {
      try {
        await api(`/api/tasks/${task.id}/status`, { method: 'PATCH', body: { status } });
      } catch (err) {
        notify(`Tarefa criada em A fazer. ${err.message}`, 'error');
      }
    }
    await load();
    return true;
  }

  async function deleteProject() {
    const project = confirmingProject;
    if (!project) return;
    setConfirmingProject(null);
    try {
      await removeProject(project.id);
      notify('Projeto excluído');
      setQuery({ projeto: null, tarefa: null }, { replace: true });
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  const people = users.filter((person) => person.active);
  const filtering = Boolean(search.trim() || assignee || projectId);

  function clearFilters() {
    setSearch('');
    setAssignee(null);
    setQuery({ projeto: null });
  }

  return (
    <>
      <header className="page-head page-head--board">
        <div>
          <h1>Quadro</h1>
          <p className="muted" role="status">
            {tasks ? `${visible.length} ${visible.length === 1 ? 'tarefa' : 'tarefas'}` : error ? 'Quadro indisponível' : 'Carregando…'}
          </p>
        </div>
        <div className="page-head__actions">
          <label className="search">
            <Search size={14} />
            <input placeholder="Filtrar tarefas" aria-label="Filtrar tarefas" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <select aria-label="Filtrar por projeto" value={projectId} onChange={(event) => setQuery({ projeto: event.target.value })}>
            <option value="">Todos os projetos</option>
            {projects?.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
          {user.role === 'ADMIN' && selectedProject && (
            <button type="button" className="icon-btn" aria-label={`Excluir projeto ${selectedProject.name}`} title="Excluir projeto" onClick={() => setConfirmingProject(selectedProject)}>
              <Trash2 size={15} />
            </button>
          )}
          <div className="people-filter" role="group" aria-label="Filtrar por responsável">
            {people.map((person) => (
              <button
                key={person.id}
                type="button"
                className={assignee === person.id ? 'is-on' : ''}
                aria-pressed={assignee === person.id}
                aria-label={`Tarefas de ${person.name}`}
                onClick={() => setAssignee(assignee === person.id ? null : person.id)}
              >
                <Avatar name={person.name} size={28} />
              </button>
            ))}
          </div>
          {canManage && (
            <>
              <button type="button" className="btn" title="Novo projeto" onClick={() => setQuery({ novoProjeto: '1' })}>
                <FolderPlus size={15} aria-hidden="true" />
                <span className="btn__label">Novo projeto</span>
              </button>
              <button type="button" className="btn btn--primary" aria-label="Nova tarefa" disabled={!hasProjects} onClick={() => setQuery({ nova: '1' })}>
                <Plus size={15} aria-hidden="true" />
                <span>
                  Nova<span className="btn__rest"> tarefa</span>
                </span>
              </button>
            </>
          )}
        </div>
      </header>

      {error && <LoadError message={error} onRetry={retry} />}

      {!tasks && !error && <BoardSkeleton />}

      {projects?.length === 0 && (
        <EmptyState
          icon={FolderPlus}
          className="board-empty"
          title="Nenhum projeto ainda"
          text={canManage ? 'Crie o primeiro projeto para começar a adicionar tarefas.' : 'Quando a gestão criar um projeto, as tarefas aparecem aqui.'}
        >
          {canManage && (
            <button type="button" className="btn btn--primary" onClick={() => setQuery({ novoProjeto: '1' })}>
              <FolderPlus size={15} />
              Criar projeto
            </button>
          )}
        </EmptyState>
      )}

      {tasks && projects?.length > 0 && visible.length === 0 && (
        <EmptyState
          icon={SearchX}
          className="board-empty"
          title={filtering ? 'Nada com esses filtros' : 'O quadro está vazio'}
          text={filtering ? 'Ajuste a busca, o projeto ou a pessoa.' : canManage ? 'Adicione a primeira tarefa em uma das colunas.' : 'Quando houver tarefas, elas aparecem aqui.'}
        >
          {filtering && (
            <button type="button" className="btn" onClick={clearFilters}>
              Limpar filtros
            </button>
          )}
        </EmptyState>
      )}

      {tasks && projects?.length !== 0 && (
        <DndContext
          sensors={sensors}
          accessibility={dragAccessibility}
          collisionDetection={boardCollision}
          onDragStart={({ active }) => setDragging(active.data.current?.task ?? null)}
          onDragCancel={() => setDragging(null)}
          onDragEnd={handleDragEnd}
        >
          <div className="board">
            {columns.map((column) => (
              <Column key={column.status} column={column} tasks={column.tasks} canMove={canMove} canCreate={canManage && hasProjects} onOpen={(task) => setQuery({ tarefa: String(task.id) })} onQuickAdd={quickAdd} />
            ))}
          </div>
          {/* Fora da página: a transformação da transição de entrada deslocaria o cartão flutuante, que é position: fixed */}
          {createPortal(
            <DragOverlay dropAnimation={reducedMotion ? null : { duration: 200, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }}>
              {dragging && (
                <motion.div className={`task task--overlay ${dragging.status === 'DONE' ? 'task--done' : ''}`} initial={{ rotate: 0, scale: 1 }} animate={{ rotate: 2.5, scale: 1.04 }} transition={{ type: 'spring', stiffness: 380, damping: 22 }}>
                  <TaskCardBody task={dragging} />
                </motion.div>
              )}
            </DragOverlay>,
            document.body,
          )}
        </DndContext>
      )}

      <AnimatePresence>
        {openTask && (
          <TaskPanel
            key={openTask.id}
            task={openTask}
            refresh={refresh}
            projects={projects ?? []}
            users={users}
            onClose={() => setQuery({ tarefa: null })}
            onChanged={load}
            onDeleted={() => {
              setQuery({ tarefa: null }, { replace: true });
              load();
            }}
          />
        )}
        {creating && canManage && hasProjects && (
          <NewTaskDialog
            key="new"
            projects={projects}
            users={users}
            defaultProjectId={projectId}
            onClose={() => setQuery({ nova: null })}
            onCreated={() => {
              setQuery({ nova: null });
              notify('Tarefa criada');
              load();
            }}
          />
        )}
        {creatingProject && canManage && (
          <ProjectDialog
            key="new-project"
            onClose={() => setQuery({ novoProjeto: null })}
            onCreated={(project) => {
              setQuery({ novoProjeto: null, projeto: String(project.id) });
              notify('Projeto criado');
            }}
          />
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={Boolean(confirmingProject)}
        title="Excluir este projeto?"
        text={`${confirmingProject?.name ?? 'O projeto'} e todas as suas tarefas, comentários e histórico serão apagados. Essa ação não pode ser desfeita.`}
        confirmLabel="Excluir projeto"
        onConfirm={deleteProject}
        onCancel={() => setConfirmingProject(null)}
      />
    </>
  );
}
