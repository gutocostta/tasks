# Gerenciador de Tarefas — Next.js 15 + tRPC

CRUD de tarefas com estado em memória, SSR na listagem, infinite scroll, filtros na URL e contadores por status.

## Como rodar

npm install
npm run dev

Acesse http://localhost:3000. A aplicação sobe com 30 tarefas de exemplo.

## Stack

- Next.js 15 (App Router, React 19)
- tRPC v11 + TanStack Query v5
- Zod para validação
- superjson para serializar Date sem perda
- Vitest + Testing Library (unitário e componente)
- Playwright (E2E)
- ESLint (flat config) + Prettier

## Arquitetura

Backend (src/server/):

- db.ts — store em Map, guardado no globalThis para sobreviver ao hot-reload
- trpc.ts — init do tRPC, transformer e errorFormatter que expõe erros de Zod por campo
- routers/task.ts — procedures list, byId, create, update, delete, counts
- caller.ts — caller server-side usado no SSR

Frontend (src/app/, src/components/):

- page.tsx — Server Component que lê searchParams e cookies, chama o caller e entrega os dados prontos ao HTML
- TaskList.tsx — useInfiniteQuery hidratado com initialData do SSR; IntersectionObserver dispara fetchNextPage
- TaskFilters.tsx — busca com debounce, contadores clicáveis, ordenação e persistência em cookie
- TaskForm.tsx — formulário controlado, validação no cliente + exibição de erros do Zod vindos do backend

## Decisões principais

1. SSR via caller, não via HTTP. Chamar o router em processo evita um fetch para si mesmo e mantém os tipos.
2. initialData no useInfiniteQuery. O cache do React Query nasce populado com o que o servidor renderizou.
3. Validação em duas camadas. Cliente para feedback imediato; Zod no backend como fonte da verdade.
4. Erros de domínio no store, TRPCError no router. O store não conhece transporte.
5. globalThis para o store. Em dev o Next reavalia módulos no hot-reload; sem isso a lista zeraria.
6. Filtros na URL. A URL é a fonte da verdade; o cookie guarda a última visão como fallback.
7. Contadores ignoram o filtro de status. Mostram o universo da busca atual, não o resultado filtrado.
8. Ordenação no backend, antes de paginar. Ordenar no cliente quebraria o infinite scroll.

## Endpoints tRPC

| Procedure   | Tipo     | Input                                         | Erros                  |
| ----------- | -------- | --------------------------------------------- | ---------------------- |
| task.list   | query    | { limit?, cursor?, search?, status?, ordem? } | —                      |
| task.byId   | query    | { id }                                        | NOT_FOUND, BAD_REQUEST |
| task.create | mutation | { titulo, descricao?, status? }               | BAD_REQUEST            |
| task.update | mutation | { id, titulo?, descricao?, status? }          | NOT_FOUND, BAD_REQUEST |
| task.delete | mutation | { id }                                        | NOT_FOUND              |
| task.counts | query    | { search? }                                   | —                      |

## Scripts

- npm run dev — servidor de desenvolvimento
- npm run build — build de produção
- npm test — testes unitários e de componente
- npm run test:coverage — testes com relatório de cobertura
- npm run test:e2e — testes Playwright
- npm run lint — ESLint
- npm run format:check — verifica formatação

## Limitações conhecidas

- Estado em memória: reiniciar o servidor zera os dados (por design do desafio).
- Sem autenticação — o contexto do tRPC está preparado para recebê-la.
- Playwright roda com workers: 1 porque o store é global no processo.
