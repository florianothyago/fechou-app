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

---

## 4. Variáveis de Ambiente Recomendadas (Produção)

| Variável | Descrição | Exemplo |
| :--- | :--- | :--- |
| `JWT_SECRET` | Chave de 32+ chars para assinatura de JWT | `openssl rand -base64 32` |
| `NODE_ENV` | Define o ambiente | `production` |
| `DATABASE_URL` | String de conexão PostgreSQL com SSL | `postgresql://user:pass@host:5432/fechou?sslmode=require` |
| `DIRECT_URL` | String de conexão direta para Prisma Migrations | `postgresql://user:pass@host:5432/fechou?sslmode=require` |
