import { motion } from 'framer-motion';
import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { SkipLink } from '../components/states.jsx';
import { Logo } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../lib/demo.js';

export default function Login() {
  const { user, login, expired } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/app" replace />;

  async function enter(credentials) {
    setError('');
    setSubmitting(true);
    try {
      await login(credentials.email, credentials.password);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <>
      <SkipLink />
      <main className="login" id="conteudo" tabIndex={-1}>
        <div className="login__glow" aria-hidden="true" />
        <motion.section className="login__card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
          <Link to="/" aria-label="Página inicial do TaskForge">
            <Logo />
          </Link>
          <h1>Entrar no TaskForge</h1>
          {expired && !error && (
            <p className="muted login__notice" role="status">
              Sua sessão expirou. Entre novamente.
            </p>
          )}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              enter({ email, password });
            }}
          >
            <label className="field">
              E-mail
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="field">
              Senha
              <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
              {submitting ? 'Entrando…' : 'Entrar'}
            </button>
          </form>

          <p className="login__divider">Ou explore com uma conta de demonstração</p>
          <div className="login__demo">
            {DEMO_ACCOUNTS.map((account) => (
              <button key={account.email} type="button" className="btn" disabled={submitting} onClick={() => enter({ email: account.email, password: DEMO_PASSWORD })}>
                {account.label}
              </button>
            ))}
          </div>
        </motion.section>
      </main>
    </>
  );
}
