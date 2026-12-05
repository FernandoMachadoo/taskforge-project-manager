import { Component } from 'react';

/** Evita a tela em branco quando algo quebra na renderização ou um pacote da página não carrega. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous) {
    // Navegar para outra página dá uma nova chance
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="crash" role="alert">
        <h1>Algo deu errado nesta tela</h1>
        <p className="muted">Pode ser uma falha de conexão ou uma versão nova do app. Recarregar costuma resolver.</p>
        <div className="crash__actions">
          <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
            Recarregar página
          </button>
          <a className="btn" href="/">
            Ir para o início
          </a>
        </div>
      </div>
    );
  }
}
