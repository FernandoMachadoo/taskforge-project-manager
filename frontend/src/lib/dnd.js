import { pointerWithin, rectIntersection } from '@dnd-kit/core';
import { COLUMNS } from './labels.js';

// Pelo teclado não há ponteiro: a coluna alvo é a que o cartão arrastado sobrepõe
export function boardCollision(args) {
  return args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args);
}

/** Setas esquerda e direita levam o cartão direto à coluna vizinha. */
export function columnCoordinates(event, { currentCoordinates, context: { active, over, collisionRect, droppableRects } }) {
  if (!event.code.startsWith('Arrow')) return undefined;
  event.preventDefault();

  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.code] ?? 0;
  const status = over?.id ?? active?.data.current?.task.status;
  const next = COLUMNS[COLUMNS.findIndex((column) => column.status === status) + step];
  const rect = step && next && droppableRects.get(next.status);
  if (!rect || !collisionRect) return currentCoordinates;

  return { x: rect.left + (rect.width - collisionRect.width) / 2, y: collisionRect.top };
}
