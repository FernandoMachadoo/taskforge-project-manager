import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { useDialog, usePopover } from './dialog.js';

function Dialog({ name, onClose, restoreTo, children }) {
  const ref = useDialog(onClose, { restoreTo });
  return (
    <div ref={ref} role="dialog" aria-label={name}>
      <button type="button">{name} primeiro</button>
      <input aria-label={`${name} campo`} data-autofocus />
      {children}
    </div>
  );
}

function Nested() {
  const [outer, setOuter] = useState(false);
  const [inner, setInner] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOuter(true)}>
        Abrir
      </button>
      {outer && (
        <Dialog name="Fora" onClose={() => setOuter(false)}>
          <button type="button" onClick={() => setInner(true)}>
            Abrir interno
          </button>
        </Dialog>
      )}
      {inner && <Dialog name="Dentro" onClose={() => setInner(false)} />}
    </>
  );
}

const button = (name) => screen.getByRole('button', { name });

describe('useDialog', () => {
  it('foca o campo marcado, trava a rolagem e devolve o foco a quem abriu com Esc', async () => {
    const user = userEvent.setup();
    render(<Nested />);
    await user.click(button('Abrir'));

    expect(screen.getByLabelText('Fora campo')).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button('Abrir')).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
  });

  it('prende o Tab nas duas direções', async () => {
    const user = userEvent.setup();
    render(<Nested />);
    await user.click(button('Abrir'));

    button('Abrir interno').focus();
    await user.tab();
    expect(button('Fora primeiro')).toHaveFocus();
    await user.tab({ shift: true });
    expect(button('Abrir interno')).toHaveFocus();
  });

  it('Esc fecha apenas o diálogo do topo', async () => {
    const user = userEvent.setup();
    render(<Nested />);
    await user.click(button('Abrir'));
    await user.click(button('Abrir interno'));
    expect(screen.getByLabelText('Dentro campo')).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Dentro' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Fora' })).toBeInTheDocument();
    expect(button('Abrir interno')).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('sem quem abriu, devolve o foco ao alvo de restoreTo', async () => {
    const user = userEvent.setup();
    function Direct() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button type="button" id="cartao">
            Cartão
          </button>
          {open && <Dialog name="Direto" restoreTo="#cartao" onClose={() => setOpen(false)} />}
        </>
      );
    }
    render(<Direct />);
    await user.keyboard('{Escape}');
    expect(button('Cartão')).toHaveFocus();
  });
});

describe('usePopover', () => {
  function Popover() {
    const [open, setOpen] = useState(false);
    const { container, trigger } = usePopover(open, setOpen);
    return (
      <>
        <div ref={container}>
          <button ref={trigger} type="button" onClick={() => setOpen(!open)}>
            Menu
          </button>
          {open && <button type="button">Item</button>}
        </div>
        <button type="button">Outro</button>
      </>
    );
  }

  it('fecha com Esc devolvendo o foco, e com clique fora', async () => {
    const user = userEvent.setup();
    render(<Popover />);

    await user.click(button('Menu'));
    button('Item').focus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Item' })).not.toBeInTheDocument();
    expect(button('Menu')).toHaveFocus();

    await user.click(button('Menu'));
    await user.click(button('Outro'));
    expect(screen.queryByRole('button', { name: 'Item' })).not.toBeInTheDocument();
  });
});
