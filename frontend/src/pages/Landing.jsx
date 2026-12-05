import { LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Bell, Check, Command, GitBranch, Lock, MessageSquare, Minus, Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SkipLink } from '../components/states.jsx';
import { Avatar, Logo } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../lib/demo.js';

const STACK = ['Java 21', 'Spring Boot 3', 'Spring Security', 'JPA', 'Flyway', 'PostgreSQL', 'React 18', 'SCSS', 'dnd-kit', 'Framer Motion', 'GitHub Actions'];

// Cena ilustrativa: uma sequência de movimentos que o quadro repete sozinho
const START = {
  todo: [
    { id: 1, title: 'Revisar fluxo de checkout', who: 'Camila Rocha', priority: 'high' },
    { id: 2, title: 'Testes de carga', who: 'Beatriz Lopes', priority: 'medium' },
  ],
  doing: [{ id: 3, title: 'Integrar gateway', who: 'Tiago Nunes', priority: 'high' }],
  done: [{ id: 4, title: 'Auditoria de acessos', who: 'Rafael Mendes', priority: 'low' }],
};
const STEPS = [
  { id: 3, from: 'doing', to: 'done' },
  { id: 1, from: 'todo', to: 'doing' },
  { id: 2, from: 'todo', to: 'doing' },
  { id: 1, from: 'doing', to: 'done' },
];
const COLUMN_TITLES = { todo: 'A fazer', doing: 'Em andamento', done: 'Concluído' };

const PERMISSIONS = [
  ['Mover as próprias tarefas', true, true, true],
  ['Criar e editar tarefas', true, true, false],
  ['Ver relatórios', true, true, false],
  ['Gerenciar equipe', true, false, false],
];

const inView = {
  initial: { opacity: 0, y: 22 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
};

function moveCard(columns, { id, from, to }) {
  const card = columns[from].find((item) => item.id === id);
  if (!card) return columns;
  return { ...columns, [from]: columns[from].filter((item) => item.id !== id), [to]: [card, ...columns[to]] };
}

function DemoBoard({ paused }) {
  const reduced = useReducedMotion();
  const [columns, setColumns] = useState(START);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (reduced || paused) return undefined;
    const timer = setTimeout(
      () => {
        if (step === STEPS.length) {
          setColumns(START);
          setStep(0);
        } else {
          setColumns((current) => moveCard(current, STEPS[step]));
          setStep(step + 1);
        }
      },
      step === STEPS.length ? 2600 : 1500,
    );
    return () => clearTimeout(timer);
  }, [step, reduced, paused]);

  return (
    <div className="demo-board" aria-hidden="true">
      <LayoutGroup>
        {Object.entries(columns).map(([key, cards]) => (
          <div key={key} className="demo-board__column">
            <p>
              {COLUMN_TITLES[key]} <span>{cards.length}</span>
            </p>
            {cards.map((card) => (
              <motion.div key={card.id} layoutId={`demo-${card.id}`} className="demo-card" transition={{ type: 'spring', stiffness: 170, damping: 22 }}>
                <span>{card.title}</span>
                <footer>
                  <i className={`demo-card__flag demo-card__flag--${card.priority}`} />
                  <Avatar name={card.who} size={20} />
                </footer>
              </motion.div>
            ))}
          </div>
        ))}
      </LayoutGroup>
    </div>
  );
}

export default function Landing() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [entering, setEntering] = useState(null);
  const [error, setError] = useState(null);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();

  async function enter(account, { keepSession = false } = {}) {
    // Escolher um perfil específico troca a sessão; o botão principal só volta ao quadro
    if (user && (keepSession || user.email === account.email)) {
      navigate('/app');
      return;
    }
    setEntering(account.email);
    setError(null);
    try {
      await login(account.email, DEMO_PASSWORD);
      navigate('/app');
    } catch (err) {
      setError({ source: keepSession ? 'hero' : 'roles', message: err.message });
      setEntering(null);
    }
  }

  return (
    <div className={`landing ${paused ? 'is-paused' : ''}`}>
      <SkipLink />
      <div className="landing__glow" aria-hidden="true" />
      <header className="landing__nav">
        <Logo />
        <nav aria-label="Seções">
          <a href="#recursos">Recursos</a>
          <a href="#engenharia">Engenharia</a>
        </nav>
        <Link className="btn" to={user ? '/app' : '/login'}>
          {user ? 'Abrir quadro' : 'Entrar'}
        </Link>
      </header>

      <main id="conteudo" tabIndex={-1}>
        <section className="hero">
          <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
            Do pedido à entrega,
            <br />
            sem perder o fio.
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}>
            Quadro, conversas e relatórios da equipe em um só lugar, com a velocidade de quem usa o teclado.
          </motion.p>

          <motion.div className="hero__cta" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}>
            <button type="button" className="btn btn--primary btn--large" disabled={entering !== null} onClick={() => enter(DEMO_ACCOUNTS[1], { keepSession: true })}>
              {entering ? 'Abrindo…' : 'Abrir a demonstração'}
              <ArrowRight size={16} />
            </button>
            <p className="muted">Sem cadastro. Conta de gestão com dados de exemplo.</p>
          </motion.div>
          {error?.source === 'hero' && (
            <p className="error" role="alert">
              {error.message}
            </p>
          )}

          <motion.div className="hero__product" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}>
            <DemoBoard paused={paused} />
          </motion.div>
          {!reduced && (
            <button type="button" className="hero__pause" onClick={() => setPaused(!paused)}>
              {paused ? <Play size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}
              {paused ? 'Retomar animações' : 'Pausar animações'}
            </button>
          )}
        </section>

        <section className="stack" aria-label="Tecnologias usadas">
          <div className="stack__track">
            {[...STACK, ...STACK].map((item, index) => (
              <span key={index} aria-hidden={index >= STACK.length || undefined} className={index >= STACK.length ? 'is-copy' : undefined}>
                {item}
              </span>
            ))}
          </div>
        </section>

        <section id="recursos" className="features">
          <motion.h2 {...inView}>Feito para o ritmo de quem entrega.</motion.h2>
          <div className="features__grid">
            <motion.article {...inView} className="feature feature--wide">
              <Command size={18} />
              <h3>Tudo a um atalho</h3>
              <p>Abra qualquer tarefa ou execute uma ação com Ctrl K, sem tirar as mãos do teclado.</p>
              <div className="mock-palette" aria-hidden="true">
                <span>
                  <kbd>Ctrl K</kbd> Integrar gateway
                </span>
                <span className="is-on">Integrar gateway de pagamento</span>
                <span>Mudar para tema claro</span>
              </div>
            </motion.article>
            <motion.article {...inView} className="feature">
              <MessageSquare size={18} />
              <h3>Contexto em cada tarefa</h3>
              <p>Comentários e histórico completo no painel da própria tarefa.</p>
              <div className="mock-note" aria-hidden="true">
                <Avatar name="Camila Rocha" size={26} />
                <span>
                  <strong>Camila Rocha</strong>
                  Validei o fluxo, pode seguir.
                </span>
              </div>
            </motion.article>
            <motion.article {...inView} className="feature">
              <Bell size={18} />
              <h3>Quem precisa saber, sabe</h3>
              <p>Notificações ao receber, mover, comentar ou concluir, e nunca da própria ação.</p>
              <div className="mock-note" aria-hidden="true">
                <span className="mock-note__dot" />
                <span>
                  Tiago Nunes comentou na sua tarefa
                  <small>há 5 minutos</small>
                </span>
              </div>
            </motion.article>
            <motion.article {...inView} className="feature feature--wide">
              <Lock size={18} />
              <h3>Permissões na API, não só na tela</h3>
              <p>Três perfis com regras aplicadas pelo Spring Security e cobertas por testes de integração.</p>
              <table className="matrix">
                <thead>
                  <tr>
                    <td>
                      <span className="sr-only">Ação</span>
                    </td>
                    <th scope="col">Admin</th>
                    <th scope="col">Gestão</th>
                    <th scope="col">Membro</th>
                  </tr>
                </thead>
                <tbody>
                  {PERMISSIONS.map(([label, ...roles]) => (
                    <tr key={label}>
                      <td>{label}</td>
                      {roles.map((allowed, index) => (
                        <td key={index}>
                          {allowed ? <Check size={15} className="is-good" aria-hidden="true" /> : <Minus size={15} className="muted" aria-hidden="true" />}
                          <span className="sr-only">{allowed ? 'Permitido' : 'Sem acesso'}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.article>
          </div>
        </section>

        <section id="engenharia" className="engineering">
          <motion.div {...inView}>
            <GitBranch size={20} />
            <h2>Experimente cada perfil.</h2>
            <p className="muted">Java 21 e Spring Boot no servidor, migrações versionadas com Flyway e integração contínua em cada commit.</p>
            {error?.source === 'roles' && (
              <p className="error" role="alert">
                {error.message}
              </p>
            )}
            <div className="engineering__roles">
              {DEMO_ACCOUNTS.map((account) => (
                <button key={account.email} type="button" className="btn" disabled={entering !== null} onClick={() => enter(account)}>
                  Entrar como {account.label}
                </button>
              ))}
            </div>
          </motion.div>
        </section>

      </main>

      <footer className="landing__footer">
        <Logo />
        <span>Projeto de portfólio. Os dados exibidos são fictícios.</span>
      </footer>
    </div>
  );
}
