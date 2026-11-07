---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../execution/WORK-QUEUE.json).

# Cartão — Next.js 16 (App Router)

Versão instalada: **16.4.3** (última estável em 2026-10-29). Fonte: documentação da própria versão em `node_modules/next/dist/docs/` (474 páginas). Leia a página citada antes de usar uma API; não confie em memória de versões anteriores.

## Regras e armadilhas

1. **APIs de requisição só assíncronas.** `cookies()`, `headers()`, `draftMode()`, `params` e `searchParams` exigem `await`; o acesso síncrono foi removido. Use os tipos gerados `PageProps<'/rota/[id]'>`, `LayoutProps`, `RouteContext` (`npx next typegen`). Fonte: `01-app/02-guides/upgrading/version-16.md` § Async Request APIs.
2. **`middleware` virou `proxy`.** O nome `middleware.ts` e a exportação `middleware` estão obsoletos; o novo é `proxy.ts` com `export function proxy`. O proxy roda só em Node (sem edge). **Neste projeto** a autorização vive em `src/middleware.ts` (DEC-014, ARCH-006: injeta e limpa `x-salon-id`, `x-user-role`…). Renomear é tarefa própria do marco M1, junto com o teste de arquitetura que cita o arquivo; nenhuma tela faz isso por conta própria. Fonte: mesmo guia § `middleware` to `proxy`; `01-app/01-getting-started/16-proxy.md`.
3. **Cache.** O projeto **não** liga `cacheComponents`. Route Handlers não são cacheados por padrão. `revalidateTag(tag, perfil)` agora exige o segundo argumento; `updateTag` (só em Server Actions) dá "leio o que escrevi"; `refresh()` recarrega o roteador a partir de uma Server Action; `cacheLife`/`cacheTag` são estáveis. Fonte: § Caching APIs; `01-getting-started/08-caching.md`.
4. **Dados do cliente ficam com TanStack Query** (ver [dados-ao-vivo.md](dados-ao-vivo.md)), seguindo o guia oficial `02-guides/client-side-data-fetching/tanstack-query.md`: um `QueryClient` novo por render no servidor e um único no navegador.
5. **Streaming/SSE em Route Handlers:** devolver `new Response(ReadableStream)`; proxies (Nginx) seguram o fluxo, então enviar `X-Accel-Buffering: no`. Plataformas serverless podem cortar conexões longas; o projeto usa `output: "standalone"` (servidor Node), adequado para SSE. Fonte: `02-guides/streaming.md` § Streaming in Route Handlers e § What can affect streaming.
6. **Rotas paralelas exigem `default.tsx`** em todo slot, senão o build falha (útil para painel lateral como rota). Fonte: § Parallel Routes `default.js` requirement.
7. **`next/image`:** imagem local com query string, `qualities`, `imageSizes` e `minimumCacheTTL` mudaram de padrão; fotos do Storage remoto precisam de `images.remotePatterns` (não `domains`, obsoleto). Fonte: § `next/image` changes.
8. **Turbopack é o padrão** em `dev` e `build`; não adicionar configuração de webpack. **`next lint` foi removido**: usar `eslint` direto (config plana). Fonte: § Turbopack by default, § Removals.
9. **Navegação** faz pré-carregamento incremental e deduplica layouts; não há código a mudar, mas evite `prefetch` manual sem motivo. Fonte: § Enhanced Routing and Navigation.

## Uso neste projeto

- Server Component busca o primeiro dado e passa ao cliente; a partir daí o TanStack Query mantém o cache (padrão "dados iniciais do servidor" do guia).
- Route Handlers finos: leem o contexto pelos headers do proxy (`extractTenantContext`) e delegam para `src/modules/<modulo>/index.ts` (ARCH-004/006). Nunca importar `db` numa rota.
- Rotas novas do canal ao vivo usam runtime Node e não usam cache.
