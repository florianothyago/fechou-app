# DevSecOps & Diretrizes de Segurança — Projeto Fechou

Este documento descreve as práticas de segurança e higienização implementadas para o ambiente de produção do **Fechou**.

---

## 1. Gestão de JWT e Autenticação

### Remocao de Fallbacks Inseguros
- Em ambiente de produção (`NODE_ENV === 'production'`), a variável de ambiente `JWT_SECRET` é **estritamente obrigatória**.
- Na função `jwtSecret()` em [`src/lib/auth.ts`](file:///Users/thyago/Documents/Projects/Fechou/app/src/lib/auth.ts), o valor de `process.env.JWT_SECRET` é higienizado com `.trim()`.
- Se a variável estiver ausente, vazia ou contendo apenas espaços em branco, a aplicação **interrompe o processo imediatamente** lançando a exceção:
  `Error: JWT_SECRET must be configured in production`
- Em desenvolvimento/teste local (`NODE_ENV !== 'production'`), utiliza-se o segredo controlado de desenvolvimento `fechou-development-only-secret`.

### Segurança dos Cookies de Sessão
- Cookies de sessão (`fechou-session`) são emitidos com as seguintes flags de segurança:
  - `httpOnly: true` (proteção contra roubo por XSS)
  - `secure: process.env.NODE_ENV === 'production'` (transporte restrito a HTTPS em produção)
  - `sameSite: 'lax'` (mitigação contra CSRF)
  - `maxAge: 7 dias`

---

## 2. Sanitização de Cabeçalhos e Middleware

### Sanitização de Cabeçalhos Internos (Spoofing Prevention)
- O [`src/middleware.ts`](file:///Users/thyago/Documents/Projects/Fechou/app/src/middleware.ts) sanitiza requisições removendo preventivamente quaisquer cabeçalhos internos provindos do cliente (`x-salon-id`, `x-user-id`, `x-user-email`, `x-profissional-id`, `x-user-role`).
- Apenas após a verificação criptográfica do token JWT os cabeçalhos de contexto de tenant/usuário são reinjetados de forma confiável para as API routes.

---

## 3. Configuração de Build & Infrastructure

### Build Standalone (Next.js)
- O `next.config.ts` utiliza `output: "standalone"`, gerando uma imagem mínima do servidor sem dependências desnecessárias de dev.

### Proxy Reverso com Caddy
- O [`Caddyfile`](file:///Users/thyago/Documents/Projects/Fechou/app/Caddyfile) gerencia as conexões de entrada repassando os cabeçalhos de origem:
  - `X-Forwarded-For`
  - `X-Forwarded-Proto`
  - `X-Real-IP`

### Healthcheck
- `GET /api/health` é público e executa `SELECT 1` no PostgreSQL.
- `200 {"status":"ok","database":"ok"}` indica aplicação e banco respondendo.
- `503 {"status":"degraded","database":"error"}` deve tirar a instância do balanceador e abrir investigação.

---

## 4. Variáveis de Ambiente Recomendadas (Produção)

| Variável | Descrição | Exemplo |
| :--- | :--- | :--- |
| `JWT_SECRET` | Chave de 32+ chars para assinatura de JWT | `openssl rand -base64 32` |
| `NODE_ENV` | Define o ambiente | `production` |
| `DATABASE_URL` | URL usada pela aplicação; escolha o modo de pool compatível com o workload | `postgresql://user:pass@pooler/fechou?sslmode=require` |
| `DIRECT_URL` | URL direta/session para Prisma Migrations; confirme host, pool mode e porta no provedor | `postgresql://user:pass@direct/fechou?sslmode=require` |

## 5. Gates de release e migração

Antes de publicar:

```sh
npm ci
npm run db:generate
npm run lint
npx tsc --noEmit
npm test
npm run build
```

Para integração local com PostgreSQL descartável:

```sh
npm run db:integration:up
DATABASE_URL=postgresql://fechou:fechou@127.0.0.1:55432/fechou \
DIRECT_URL=postgresql://fechou:fechou@127.0.0.1:55432/fechou \
npm run db:migrate:deploy
DATABASE_URL=postgresql://fechou:fechou@127.0.0.1:55432/fechou \
DIRECT_URL=postgresql://fechou:fechou@127.0.0.1:55432/fechou \
npm run test:integration
npm run db:integration:down
```

O CI reproduz esse gate com um serviço PostgreSQL 16 em
`.github/workflows/ci.yml`.

Em produção, aplicar apenas migrações versionadas e após backup:

```sh
npm run db:status
npm run db:migrate:deploy
curl -fsS https://SEU_HOST/api/health
```

`db:reset` é exclusivo para desenvolvimento local. A migração de valores monetários valida precisão, sinal e faixa antes de converter os valores legados para centavos; se a validação falhar, ela aborta sem aplicar a conversão.

## 6. Dependências

`npm audit --audit-level=high` foi executado em 2026-08-04 com resultado `found
0 vulnerabilities`. As correções aplicadas foram upgrades compatíveis e
overrides transitivos para `js-yaml` 4.3.1 e `prismjs` 1.30.0; upgrades
breaking não foram aplicados automaticamente.

O build ainda emite apenas o aviso operacional de que a convenção `middleware`
do Next.js será substituída por `proxy`; a migração é uma tarefa técnica
separada e não bloqueia o build atual.
