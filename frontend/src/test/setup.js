import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach } from 'vitest';

// Animações terminam na hora: os testes não dependem de tempo de transição
MotionGlobalConfig.skipAnimations = true;

// O jsdom não calcula layout; sem retângulos o diálogo consideraria tudo invisível
Element.prototype.getClientRects = function getClientRects() {
  return this.isConnected ? [{ width: 1, height: 1 }] : [];
};
Element.prototype.scrollIntoView = () => {};
window.scrollTo = () => {};

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.body.style.overflow = '';
});
