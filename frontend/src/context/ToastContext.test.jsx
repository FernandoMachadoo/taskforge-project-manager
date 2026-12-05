import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from './ToastContext.jsx';

// A animação de saída não anda com o relógio falso: aqui interessa só quando o aviso é retirado
vi.mock('framer-motion', async (original) => ({ ...(await original()), AnimatePresence: ({ children }) => children }));

function Trigger() {
  const notify = useToast();
  return (
    <>
      <button type="button" onClick={() => notify('Salvo')}>
        ok
      </button>
      <button type="button" onClick={() => notify('Falhou', 'error')}>
        erro
      </button>
    </>
  );
}

const press = (name) => fireEvent.click(screen.getByRole('button', { name }));
const wait = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('avisos', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
  });
  afterEach(() => vi.useRealTimers());

  it('sucesso some em 4 s, e o tempo para sob o ponteiro', async () => {
    press('ok');
    const toast = screen.getByText('Salvo').parentElement;
    expect(screen.getByRole('status')).toContainElement(toast);
    await wait(3000);
    fireEvent.pointerEnter(toast);
    await wait(10000);
    expect(screen.getByText('Salvo')).toBeInTheDocument();
    fireEvent.pointerLeave(toast);
    await wait(900);
    expect(screen.getByText('Salvo')).toBeInTheDocument();
    await wait(2000);
    expect(screen.queryByText('Salvo')).not.toBeInTheDocument();
  });

  it('erro fica na região de alerta até ser fechado, sem repetir', async () => {
    const region = screen.getByRole('alert');
    expect(region).toBeEmptyDOMElement();
    press('erro');
    press('erro');
    await wait(60000);
    expect(region).toHaveTextContent('Falhou');
    expect(screen.getAllByRole('button', { name: 'Fechar aviso' })).toHaveLength(1);
    press('Fechar aviso');
    await wait(2000);
    expect(screen.queryByText('Falhou')).not.toBeInTheDocument();
  });
});
