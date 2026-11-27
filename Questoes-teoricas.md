### 1. Renderização no React/Next.js

## a) As três abordagens

CSR (Client-Side Rendering) — o servidor entrega um HTML praticamente vazio e um pacote de JavaScript. O navegador baixa, executa o JS, busca os dados via API e só então monta a tela. É o modelo clássico de SPA (Create React App, Vite puro). A tela aparece depois do JS rodar.

SSR (Server-Side Rendering) — o servidor executa o React a cada requisição, busca os dados e devolve o HTML já preenchido. O navegador mostra o conteúdo imediatamente e depois "hidrata" — o React assume o HTML existente e o torna interativo. No Next.js, é o comportamento de uma página com export const dynamic = "force-dynamic" ou qualquer página que leia cookies()/headers().

SSG (Static Site Generation) — o HTML é gerado uma vez, no build, e servido como arquivo estático. Nenhum trabalho de renderização por requisição. No Next.js App Router, é o padrão quando a página não usa nada dinâmico. Com ISR (Incremental Static Regeneration), você ganha revalidação periódica sem perder o custo de servir estático.

A diferença essencial está em quando o HTML é produzido e quem paga o custo: o usuário (CSR), o servidor a cada request (SSR) ou o build (SSG).

## b) Quando cada uma ajuda e quando atrapalha

CSR brilha em aplicações atrás de login, com muita interação e estado local — dashboards, editores, ferramentas internas. O usuário já autenticou, então o primeiro carregamento lento é tolerável, e a navegação subsequente é instantânea porque não há round-trip ao servidor. Atrapalha em conteúdo público: SEO fica ruim (o crawler vê HTML vazio), o LCP é péssimo em conexões lentas e você paga o custo de baixar todo o framework antes de ver qualquer coisa. Uma landing page em CSR é um tiro no pé.

SSR é o certo para conteúdo que muda por usuário ou por requisição e precisa aparecer rápido — feed personalizado, painel com dados sensíveis, página de produto com preço em tempo real. O HTML chega pronto, o SEO funciona e o TTFB é razoável. O problema é o custo: cada visita executa React no servidor, o que exige infraestrutura mais robusta e pode ficar lento se a busca de dados for pesada. Também complica o cache (CDN não ajuda muito quando o HTML muda por usuário).

SSG é imbatível em conteúdo estável e público — blog, documentação, landing pages, catálogo que muda pouco. O HTML sai de uma CDN na borda, o TTFB é mínimo e a escalabilidade é quase gratuita. Atrapalha quando o conteúdo muda com frequência ou depende do usuário: você acaba caindo em ISR com revalidação curta, que na prática é SSR com cache — e aí perde parte da vantagem.

Um exemplo concreto de escolha errada: um e-commerce que renderiza a página de produto em CSR perde posição no Google e vê o carrinho abandonar antes do primeiro paint. O mesmo site usando SSG puro para a página de produto mostra preço desatualizado. O acerto é SSG/ISR para a ficha do produto e CSR para o carrinho e o checkout.

### 2. Backend

## a) Principais formas de implementar

- API REST — o modelo mais difundido. Recursos em URLs, verbos HTTP, status codes. Simples de entender, cacheável, funciona com qualquer cliente. O custo é a verbosidade: múltiplos endpoints para uma tela, over-fetching (traz mais campos do que você precisa) e under-fetching (precisa de várias chamadas para montar uma tela).

- GraphQL — o cliente declara exatamente o que quer. Resolve over/under-fetching e é ótimo quando há muitos clientes com necessidades diferentes (web, mobile, parceiros). O preço é complexidade: cache é difícil, o servidor precisa de proteção contra queries abusivas, e o ferramental é mais pesado.

- RPC (Remote Procedure Call) — você chama funções do servidor como se fossem locais. É a família do tRPC, gRPC e JSON-RPC. Aproxima o backend do frontend e elimina a camada de "traduzir para HTTP".

- Serverless / BFF (Backend for Frontend) — funções sob demanda (Vercel Functions, Lambda) ou uma camada dedicada a servir um frontend específico. Escala sozinho e cobra por uso. Atrapalha com cold start e conexões persistentes a banco.

= Monólito com renderização no servidor — o próprio Next.js faz o papel de backend via Server Actions e Route Handlers. Menos peças móveis, mais simples de manter em projetos pequenos.

= Backend-as-a-Service — Supabase, Firebase, Appwrite. Você não escreve o backend; configura banco, auth e storage. Rápido para validar ideia, limitado quando a regra de negócio cresce.

## b) tRPC: vantagens e desvantagens

Conheço, sim — inclusive usei no projeto de tarefas que montamos nesta conversa.

Tipagem é o grande argumento. O tipo do router é importado pelo frontend, então qualquer mudança no backend quebra a compilação do cliente. Não existe contrato desatualizado, não existe documentação que mente. Você renomeia um campo e o TypeScript aponta todos os lugares que precisam mudar. Isso elimina uma classe inteira de bugs que REST e GraphQL deixam passar.

Segurança: cuidado com a expectativa. tRPC não adiciona segurança por si só. Ele não tem autenticação, autorização, rate limiting nem validação automática — você implementa tudo isso. O que ele oferece é um ponto único de interceptação (middlewares) onde essas regras ficam fáceis de centralizar. O ganho real é que a validação com Zod no input é o caminho natural, então é difícil esquecer. Mas uma procedure pública sem middleware de auth é tão vulnerável quanto um endpoint REST público.

Escalabilidade tem dois lados. Do ponto de vista de infraestrutura, tRPC é só HTTP — escala como qualquer API. O problema é outro: o cliente precisa ser TypeScript. Se você tem app mobile nativo em Swift/Kotlin, parceiro em PHP ou integração de terceiro, tRPC não serve. Ele é uma escolha de monolito tipado de ponta a ponta, não de API pública. Para expor dados a consumidores externos, você acaba criando uma camada REST ou GraphQL paralela.

Outros pontos de atenção: o acoplamento entre front e back é total — não dá para evoluir um sem o outro. O cache HTTP é menos natural que em REST (nada de GET /tarefas cacheável por CDN). E o ecossistema é menor: menos ferramentas de teste, monitoramento e gateway prontas.

Quando vale: aplicação própria, um time, stack TypeScript unificada, velocidade de desenvolvimento importa mais que interoperabilidade. Quando não vale: API pública, múltiplos clientes em linguagens diferentes, ou time que precisa de contrato formal versionado.
