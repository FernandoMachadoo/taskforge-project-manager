import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';

const ProjectsContext = createContext(null);

const byName = (a, b) => a.name.localeCompare(b.name, 'pt-BR');

/** Lista única de projetos: a barra lateral e o quadro enxergam criações e exclusões na hora. */
export function ProjectsProvider({ children }) {
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      setProjects(await api('/api/projects'));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const create = useCallback(async (body) => {
    const project = await api('/api/projects', { method: 'POST', body });
    setProjects((current) => [...(current ?? []), project].sort(byName));
    return project;
  }, []);

  const remove = useCallback(async (id) => {
    await api(`/api/projects/${id}`, { method: 'DELETE' });
    setProjects((current) => (current ?? []).filter((project) => project.id !== id));
  }, []);

  const value = useMemo(() => ({ projects, error, reload, create, remove }), [projects, error, reload, create, remove]);
  return <ProjectsContext.Provider value={value}>{children}</ProjectsContext.Provider>;
}

export function useProjects() {
  return useContext(ProjectsContext);
}
