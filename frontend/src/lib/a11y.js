import { STATUS_LABELS } from './labels.js';

const title = (active) => active.data.current?.task.title ?? 'selecionado';
const column = (over) => STATUS_LABELS[over.id];

/** Textos do arrastar e soltar para leitores de tela. */
export const dragAccessibility = {
  screenReaderInstructions: {
    draggable:
      'Enter abre os detalhes. Para mover, pressione Espaço, escolha a coluna com as setas para a esquerda ou direita e pressione Espaço ou Enter para soltar. Esc cancela.',
  },
  announcements: {
    onDragStart: ({ active }) => `Cartão ${title(active)} selecionado.`,
    onDragOver: ({ active, over }) => (over ? `Cartão ${title(active)} sobre a coluna ${column(over)}.` : `Cartão ${title(active)} fora das colunas.`),
    onDragEnd: ({ active, over }) => (over ? `Cartão ${title(active)} solto na coluna ${column(over)}.` : `Cartão ${title(active)} solto sem mudar de coluna.`),
    onDragCancel: ({ active }) => `Movimento cancelado. Cartão ${title(active)} voltou ao lugar.`,
  },
};
