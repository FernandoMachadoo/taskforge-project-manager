import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let server;
let ServerStatus;
beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  server = await import('../lib/server.js');
  ServerStatus = (await import('./ServerStatus.jsx')).default;
});
afterEach(() => vi.useRealTimers());

const advance = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

it('mostra a partida a frio, depois a queda, e permite reconectar', async () => {
  const fetch = vi.fn().mockRejectedValue(new TypeError('fora'));
  vi.stubGlobal('fetch', fetch);
  render(<ServerStatus />);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();

  act(() => {
    server.wakeServer();
  });
  await advance(10000);
  expect(screen.getByText('Acordando o servidor…')).toBeInTheDocument();
  expect(screen.getByText('10s')).toBeInTheDocument();

  await advance(100000);
  expect(screen.getByText('Servidor sem resposta')).toBeInTheDocument();

  fetch.mockResolvedValue(new Response('ok'));
  fireEvent.click(screen.getByRole('button', { name: 'Reconectar' }));
  await advance(10);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});
