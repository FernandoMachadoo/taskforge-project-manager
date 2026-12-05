import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ProjectsProvider } from '../context/ProjectsContext.jsx';
import { ThemeProvider } from '../context/ThemeContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import { tokenStore } from '../lib/api.js';

function LocationProbe() {
  const { pathname, search } = useLocation();
  return <output data-testid="location">{pathname + search}</output>;
}

/** Monta a tela com os provedores reais; a API é a única parte simulada. */
export function renderApp(ui, { route = '/', token = 'token-de-teste', withProjects = false } = {}) {
  if (token) tokenStore.set(token);
  const content = withProjects ? <ProjectsProvider>{ui}</ProjectsProvider> : ui;
  return {
    user: userEvent.setup(),
    ...render(
      <MemoryRouter initialEntries={[route]}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              {content}
              <LocationProbe />
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>,
    ),
  };
}
