// Aplica o tema antes do primeiro paint para não piscar. Fica em arquivo próprio para a CSP não precisar liberar script inline.
try {
  document.documentElement.dataset.theme = localStorage.getItem('taskforge.theme') === 'light' ? 'light' : 'dark';
} catch (error) {
  document.documentElement.dataset.theme = 'dark';
}
