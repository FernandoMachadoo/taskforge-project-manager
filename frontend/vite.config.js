import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Porta fixa: o CORS da API libera exatamente esta origem
  server: { port: 5174, strictPort: true },
  preview: { port: 5174, strictPort: true },
});
