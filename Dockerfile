# Dependências: a mesma versão principal de Node usada nas verificações do projeto.
FROM node:22.16.0-bookworm-slim AS base
# O Prisma precisa das bibliotecas criptográficas do OpenSSL.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Construção: gera o cliente Prisma e compila o app independente.
FROM deps AS build
# PostHog: as NEXT_PUBLIC_* são embutidas no código durante o build; sem elas o PostHog fica desligado.
ARG NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN=""
ARG NEXT_PUBLIC_POSTHOG_HOST=""
ARG POSTHOG_PROJECT_ID=""
ENV NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN=$NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN \
    NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST \
    POSTHOG_PROJECT_ID=$POSTHOG_PROJECT_ID
COPY . .
RUN npx prisma generate
# Source maps (opcional): a chave pessoal do PostHog entra como segredo do BuildKit, não como ARG,
# para não ficar gravada no histórico da imagem. Só com ela o pacote de upload é instalado.
RUN --mount=type=secret,id=posthog_api_key \
    POSTHOG_API_KEY="$(cat /run/secrets/posthog_api_key 2>/dev/null || true)"; \
    if [ -n "$POSTHOG_API_KEY" ] && [ -n "$POSTHOG_PROJECT_ID" ]; then \
      npm install --no-save --no-audit --no-fund @posthog/nextjs-config@1.12.2; \
    fi; \
    POSTHOG_API_KEY="$POSTHOG_API_KEY" npm run build

# Migração: mantém as ferramentas necessárias para aplicar alterações do banco uma vez.
FROM build AS migrate
CMD ["npx", "prisma", "migrate", "deploy"]

# Execução: copia só o app compilado e usa um usuário sem privilégios de administrador.
FROM base AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
USER node
EXPOSE 3000
CMD ["node", "server.js"]
