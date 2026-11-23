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
COPY . .
RUN npx prisma generate
RUN npm run build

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
