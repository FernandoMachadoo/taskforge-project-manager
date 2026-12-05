# TaskForge

[![CI](https://github.com/FernandoMachadoo/taskforge-project-manager/actions/workflows/ci.yml/badge.svg)](https://github.com/FernandoMachadoo/taskforge-project-manager/actions/workflows/ci.yml)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)

Gestão de projetos para equipes: quadro kanban com arrastar e soltar, conversa e histórico em cada tarefa, notificações, relatórios de entrega e permissões por perfil.

**Demonstração ao vivo:** [taskforge-project-manager.vercel.app](https://taskforge-project-manager.vercel.app) · **API:** [taskforge-api-hgxy.onrender.com](https://taskforge-api-hgxy.onrender.com)

> **Aviso:** a instância pública é uma demonstração aberta. Não cadastre dados reais nem informações pessoais. Visitantes não criam nem editam usuários; projetos de exemplo não podem ser excluídos; tarefas de exemplo não podem ser excluídas, renomeadas nem reescritas; e a quantidade de registros é limitada.

**Stack:** Java 21, Spring Boot 3, Spring Security, JPA, Flyway · React 18 (JavaScript), SCSS, dnd-kit, Framer Motion · PostgreSQL (H2 em desenvolvimento)

![Página inicial com um quadro que se move sozinho](docs/inicio.png)

![Cartão sendo arrastado entre as colunas do quadro](docs/arrastando.png)

![Relatórios de entregas, carga da equipe e progresso dos projetos](docs/relatorios.png)

## Funcionalidades

**Quadro**
- Arrastar e soltar com mouse, toque e teclado, com atualização otimista
- Adição rápida direto na coluna
- Filtros por texto, projeto e pessoa
- Painel lateral da tarefa com edição em linha, comentários e histórico

**Equipe**
- Três perfis com regras aplicadas na API:

| Ação | Administração | Gestão | Membro |
|---|:---:|:---:|:---:|
| Ver quadro e comentar | ✓ | ✓ | ✓ |
| Mover tarefas | todas | todas | só as próprias |
| Criar, editar e excluir tarefas | ✓ | ✓ | |
| Criar projetos | ✓ | ✓ | |
| Ver relatórios e exportar CSV | ✓ | ✓ | |
| Excluir projetos e gerenciar usuários | ✓ | | |

- Notificações ao receber uma tarefa, quando alguém move ou comenta a sua, e quando uma tarefa criada por você é concluída
- Desativar um usuário corta o acesso na hora, mesmo com token válido

**Acompanhamento**
- Minha semana: tarefas agrupadas por prazo e atividade da equipe
- Relatórios de criadas e concluídas por semana, tempo médio de entrega, atrasos, carga da equipe e progresso por projeto
- Exportação em CSV, com proteção contra injeção de fórmulas

**Experiência**
- Página inicial com demonstração em um clique
- Paleta de comandos com `Ctrl K`: tarefas, páginas e ações
- Tema escuro e claro
- Layout adaptado ao celular, com navegação inferior

## Estrutura

```
backend/             API Spring Boot
frontend/            SPA React
database/migrations/ Scripts SQL executados pelo Flyway
database/reports.sql Consultas de conferência
docs/                Capturas de tela
render.yaml          Blueprint de deploy da API
```

## Rodando localmente

Requisitos: JDK 21 e Node.js conforme o campo `engines` de `frontend/package.json`.

Sem nenhuma configuração a API usa H2 em memória e cria os dados de demonstração, que são recriados a cada reinício. Não é preciso criar `.env`.

Terminal 1, **API** (http://localhost:8081):

```bash
cd backend
./mvnw spring-boot:run        # Windows (PowerShell): .\mvnw.cmd spring-boot:run
```

Terminal 2, **Frontend** (http://localhost:5174):

```bash
cd frontend
npm install
npm run dev
```

Na página inicial, clique em **Abrir a demonstração**. Para testar cada perfil, use a senha `demo1234`:

| Perfil | E-mail |
|---|---|
| Administração | `admin@taskforge.dev` |
| Gestão | `gerente@taskforge.dev` |
| Membro | `membro@taskforge.dev` |

As portas padrão são 8081 (API) e 5174 (frontend). O CORS da API libera por padrão exatamente a origem `http://localhost:5174`.

## Testes

Backend: 56 testes (JUnit/MockMvc). Frontend: 74 testes (Vitest + Testing Library). Ponta a ponta: 16 testes (Playwright, desktop e celular, com verificação de acessibilidade pelo axe).

```bash
# Backend: testes do projeto e empacotamento (o mesmo comando que o CI roda)
cd backend
./mvnw verify                 # Windows: .\mvnw.cmd verify

# Frontend: lint, testes unitários e build
cd ../frontend
npm run lint
npm test
npm run build

# Ponta a ponta com Playwright (sobe a API com H2 e o frontend sozinhos)
npx playwright install chromium   # só na primeira vez
npm run e2e

# Regera as capturas de tela de docs/ com dados recém-semeados
npm run e2e:captures
```

## Configuração

### API

| Variável | Padrão | Função |
|---|---|---|
| `PORT` | `8081` | Porta HTTP da API |
| `DATABASE_URL` | H2 em memória | URL JDBC. Produção: `jdbc:postgresql://host/banco?sslmode=require` |
| `DATABASE_USERNAME` | `sa` | Usuário do banco |
| `DATABASE_PASSWORD` | vazio | Senha do banco |
| `JWT_SECRET` | valor de desenvolvimento | Segredo dos tokens. No perfil `prod` é obrigatório, com pelo menos 32 caracteres |
| `CORS_ORIGINS` | `http://localhost:5174` | Origem do frontend liberada pelo CORS |
| `SEED_DEMO` | `true` (`false` no `prod`) | Cria os dados de demonstração em banco vazio |
| `DEMO_MODE` | `false` | Liga a proteção da demonstração pública: não cria nem edita usuários, protege os projetos de exemplo e limita registros |
| `DEMO_RESET_ENABLED` | `false` | **Apaga dados.** Com `DEMO_MODE`, remove periodicamente o que visitantes criaram (projetos, tarefas e comentários fora do conteúdo de exemplo). A exclusão é definitiva |
| `DEMO_RESET_MAX_AGE_HOURS` | `24` | Idade mínima do conteúdo de visitantes para ser apagado |
| `DEMO_RESET_INTERVAL_MINUTES` | `60` | Intervalo entre as limpezas |
| `TRUSTED_PROXY_HOPS` | `0` (`1` no `prod`) | Quantos proxies confiáveis existem na frente da API, para identificar o IP real no limite de tentativas de login |

O perfil `prod` (ativado no `backend/Dockerfile`) não sobe sem `JWT_SECRET` forte e `DATABASE_URL` do PostgreSQL. A mensagem de erro não mostra os valores informados.

### Frontend

| Variável | Padrão | Função |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8081` | URL base da API. Exemplo completo em `frontend/.env.example` |

Não crie arquivos `.env` reais com segredos no repositório. Use `frontend/.env.example` como modelo e as variáveis do próprio serviço de deploy.

## Deploy gratuito

| Parte | Serviço | Passos |
|---|---|---|
| Banco | [Neon](https://neon.tech) | Crie um projeto e anote host, usuário e senha |
| API | [Render](https://render.com) | New → Blueprint, aponte para este repositório e preencha as variáveis abaixo |
| Frontend | [Vercel](https://vercel.com) | Root Directory `frontend`, variável `VITE_API_URL` com a URL da API |

Variáveis da API no Render (as demais já vêm do `render.yaml`, inclusive `JWT_SECRET`, gerado automaticamente):

| Variável | Exemplo |
|---|---|
| `DATABASE_URL` | `jdbc:postgresql://host.neon.tech/taskforge?sslmode=require` |
| `DATABASE_USERNAME` | usuário do Neon |
| `DATABASE_PASSWORD` | senha do Neon |
| `CORS_ORIGINS` | `https://seu-app.vercel.app` |

No `render.yaml`, `DEMO_MODE` e `SEED_DEMO` vêm ligados. `DEMO_RESET_ENABLED` vem desligado e fica comentado: descomente o bloco para ativar a limpeza periódica de conteúdo de visitantes.

As tabelas são criadas pelo Flyway no primeiro boot. Em banco vazio, a API também cria os dados de demonstração. Com `DEMO_MODE` ligado, o seed roda a cada boot: repõe exemplos ausentes e restaura o perfil e a ativação das contas de demonstração, sem apagar nada.

**CSP do frontend:** o `frontend/vercel.json` define `connect-src` no header `Content-Security-Policy`. Os valores provisórios `https://*.onrender.com` e `https://SUBSTITUIR-PELO-HOST-EXATO-DA-API.invalid` precisam ser trocados pelo host exato da sua API (por exemplo `https://sua-api.onrender.com`). Sem isso o navegador bloqueia as chamadas à API.

No plano gratuito do Render a API hiberna após 15 minutos sem acesso, então a primeira requisição pode levar cerca de um minuto.

## Decisões técnicas

- **Uma só fonte para o schema:** o Maven copia `database/migrations` para dentro do jar, então os scripts versionados são exatamente os que rodam. O Hibernate apenas valida (`ddl-auto: validate`) e a API não sobe se o código e o banco divergirem.
- **`PUT` para editar e `PATCH /status` para mover:** separa a edição completa, restrita à gestão, da ação que membros também podem fazer, e deixa a regra de permissão simples.
- **Usuário consultado a cada requisição:** custa uma leitura por chave primária e, em troca, desativação e troca de perfil valem imediatamente, sem esperar o token expirar.
- **Histórico gravado na mesma transação da mudança:** uma alteração nunca fica sem registro, nem o registro sem a alteração.
- **Notificações por polling a cada 30 segundos:** atende bem a esse volume sem manter conexões abertas, o que pesaria no plano gratuito.
- **Atualização otimista no kanban:** o cartão muda de coluna na hora e volta se a API recusar.
- **Transição de página só de entrada:** esperar a saída de cartões com `layoutId` travaria a navegação depois de um arrasto.

## Licença

Distribuído sob a licença MIT. Veja [LICENSE](LICENSE).
