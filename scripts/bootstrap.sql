-- LEGADO: preservado para auditoria; diverge das migrations atuais (tipos monetários e nomes de tabela).
-- NÃO EXECUTAR para provisionamento atual. Use prisma/migrations/ e docs/Testing.md.
-- A inclusão no Git não representa validação deste SQL nem autorização para executá-lo.

-- ==============================================================================
-- Fechou - Script Oficial de Bootstrap do Banco de Dados (PostgreSQL / Supabase)
-- ==============================================================================
-- Este arquivo fornece a DDL idempotente consolidada para inicializar o banco de dados
-- do Fechou em ambientes PostgreSQL / Supabase quando o Prisma CLI não for utilizado.
--
-- ESTRATÉGIA OFICIAL DE MIGRATIONS E BOOTSTRAP:
-- 1. Desenvolvimento & Produção (Prisma CLI - Recomendado):
--    - Aplicação de migrations: `npx prisma migrate deploy` (ou `bun run prisma migrate deploy`)
--    - Novas alterações de schema: `npx prisma migrate dev --name <nome_da_migration>`
-- 2. Bootstrap Manual (Supabase SQL Editor ou psql):
--    - Execute o conteúdo deste script no SQL Editor do Dashboard Supabase para criar todas
--      as tabelas, chaves primárias, chaves estrangeiras, índices de multi-tenancy e constraints.
-- ==============================================================================

-- 1. SALONS (Tenant Primário)
CREATE TABLE IF NOT EXISTS "Salon" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "tema" TEXT NOT NULL DEFAULT 'day',
    "hora_abertura" INTEGER NOT NULL DEFAULT 480,
    "hora_fechamento" INTEGER NOT NULL DEFAULT 1200,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Salon_pkey" PRIMARY KEY ("id")
);

-- 2. USUARIOS
CREATE TABLE IF NOT EXISTS "usuarios" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "senha" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "profissional_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- 3. PROFISSIONAIS
CREATE TABLE IF NOT EXISTS "profissionais" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "tipoVinculo" TEXT NOT NULL DEFAULT 'comissionada',
    "geraFinanceiro" BOOLEAN NOT NULL DEFAULT true,
    "aluguel_mensal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "profissionais_pkey" PRIMARY KEY ("id")
);

-- 4. CLIENTES
CREATE TABLE IF NOT EXISTS "clientes" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "clientes_pkey" PRIMARY KEY ("id")
);

-- 5. SERVICOS
CREATE TABLE IF NOT EXISTS "servicos" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "preco_base" DOUBLE PRECISION NOT NULL,
    "duracao_minutos" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "servicos_pkey" PRIMARY KEY ("id")
);

-- 6. SERVICO_ADICIONAL (Upsells Vinculados - Tabela Pivô)
CREATE TABLE IF NOT EXISTS "servico_adicional" (
    "id" TEXT NOT NULL,
    "servico_id" TEXT NOT NULL,
    "adicional_id" TEXT NOT NULL,

    CONSTRAINT "servico_adicional_pkey" PRIMARY KEY ("id")
);

-- 7. ADICIONAIS
CREATE TABLE IF NOT EXISTS "adicionais" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "preco" DOUBLE PRECISION NOT NULL,
    "duracao_minutos" INTEGER NOT NULL DEFAULT 0,
    "modoComissao" TEXT NOT NULL DEFAULT 'herda',
    "valor_fixo" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "adicionais_pkey" PRIMARY KEY ("id")
);

-- 8. REGUAS_COMISSAO
CREATE TABLE IF NOT EXISTS "reguas_comissao" (
    "id" TEXT NOT NULL,
    "servico_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "percentual_a" DOUBLE PRECISION NOT NULL,
    "percentual_b" DOUBLE PRECISION NOT NULL,
    "percentual_c" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "reguas_comissao_pkey" PRIMARY KEY ("id")
);

-- 9. REGUAS_COMISSAO_ADICIONAL
CREATE TABLE IF NOT EXISTS "reguas_comissao_adicional" (
    "id" TEXT NOT NULL,
    "adicional_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "percentual_a" DOUBLE PRECISION NOT NULL,
    "percentual_b" DOUBLE PRECISION NOT NULL,
    "percentual_c" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "reguas_comissao_adicional_pkey" PRIMARY KEY ("id")
);

-- 10. AGENDAMENTOS
CREATE TABLE IF NOT EXISTS "agendamentos" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "cliente_id" TEXT NOT NULL,
    "profissional_id" TEXT NOT NULL,
    "servico_id" TEXT NOT NULL,
    "data_hora" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'agendado',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agendamentos_pkey" PRIMARY KEY ("id")
);

-- 11. AGENDAMENTOS_ADICIONAIS
CREATE TABLE IF NOT EXISTS "agendamentos_adicionais" (
    "id" TEXT NOT NULL,
    "agendamento_id" TEXT NOT NULL,
    "adicional_id" TEXT NOT NULL,
    "profissional_id" TEXT NOT NULL,
    "fornecedor_id" TEXT,

    CONSTRAINT "agendamentos_adicionais_pkey" PRIMARY KEY ("id")
);

-- 12. PAGAMENTOS
CREATE TABLE IF NOT EXISTS "pagamentos" (
    "id" TEXT NOT NULL,
    "agendamento_id" TEXT NOT NULL,
    "forma_pagamento" TEXT NOT NULL,
    "valor_total" DOUBLE PRECISION NOT NULL,
    "valor_servicos" DOUBLE PRECISION NOT NULL,
    "valor_gorjeta" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "data_pagamento" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pagamentos_pkey" PRIMARY KEY ("id")
);

-- 13. COMISSOES
CREATE TABLE IF NOT EXISTS "comissoes" (
    "id" TEXT NOT NULL,
    "agendamento_id" TEXT NOT NULL,
    "item_tipo" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "regua_nome" TEXT NOT NULL,
    "valor_item" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comissoes_pkey" PRIMARY KEY ("id")
);

-- 14. COMISSOES_BENEFICIARIOS
CREATE TABLE IF NOT EXISTS "comissoes_beneficiarios" (
    "id" TEXT NOT NULL,
    "comissao_id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "profissional_id" TEXT,
    "valor" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "comissoes_beneficiarios_pkey" PRIMARY KEY ("id")
);

-- 15. LEDGER (Fluxo Financeiro Centralizado)
CREATE TABLE IF NOT EXISTS "ledger" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "agendamento_id" TEXT,
    "tipo_movimento" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,
    "profissional_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_pkey" PRIMARY KEY ("id")
);

-- 16. SALDO_PROFISSIONAL
CREATE TABLE IF NOT EXISTS "saldo_profissional" (
    "id" TEXT NOT NULL,
    "profissional_id" TEXT NOT NULL,
    "saldo_a_pagar" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "salon_id" TEXT NOT NULL,

    CONSTRAINT "saldo_profissional_pkey" PRIMARY KEY ("id")
);

-- ==============================================================================
-- ÍNDICES DE PERFORMANCE E MULTI-TENANCY (ISOLAMENTO POR salon_id)
-- ==============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS "Salon_slug_key" ON "Salon"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "usuarios_email_key" ON "usuarios"("email");
CREATE INDEX IF NOT EXISTS "usuarios_salon_id_idx" ON "usuarios"("salon_id");
CREATE INDEX IF NOT EXISTS "usuarios_profissional_id_idx" ON "usuarios"("profissional_id");

CREATE INDEX IF NOT EXISTS "profissionais_salon_id_idx" ON "profissionais"("salon_id");
CREATE INDEX IF NOT EXISTS "clientes_salon_id_idx" ON "clientes"("salon_id");
CREATE INDEX IF NOT EXISTS "servicos_salon_id_idx" ON "servicos"("salon_id");

CREATE INDEX IF NOT EXISTS "servico_adicional_servico_id_idx" ON "servico_adicional"("servico_id");
CREATE INDEX IF NOT EXISTS "servico_adicional_adicional_id_idx" ON "servico_adicional"("adicional_id");
CREATE UNIQUE INDEX IF NOT EXISTS "servico_adicional_servico_id_adicional_id_key" ON "servico_adicional"("servico_id", "adicional_id");

CREATE INDEX IF NOT EXISTS "adicionais_salon_id_idx" ON "adicionais"("salon_id");
CREATE INDEX IF NOT EXISTS "reguas_comissao_servico_id_idx" ON "reguas_comissao"("servico_id");
CREATE INDEX IF NOT EXISTS "reguas_comissao_adicional_adicional_id_idx" ON "reguas_comissao_adicional"("adicional_id");

CREATE INDEX IF NOT EXISTS "agendamentos_salon_id_idx" ON "agendamentos"("salon_id");
CREATE INDEX IF NOT EXISTS "agendamentos_profissional_id_idx" ON "agendamentos"("profissional_id");
CREATE INDEX IF NOT EXISTS "agendamentos_data_hora_idx" ON "agendamentos"("data_hora");
CREATE INDEX IF NOT EXISTS "agendamentos_status_idx" ON "agendamentos"("status");

CREATE INDEX IF NOT EXISTS "agendamentos_adicionais_agendamento_id_idx" ON "agendamentos_adicionais"("agendamento_id");
CREATE INDEX IF NOT EXISTS "pagamentos_agendamento_id_idx" ON "pagamentos"("agendamento_id");
CREATE INDEX IF NOT EXISTS "comissoes_agendamento_id_idx" ON "comissoes"("agendamento_id");
CREATE INDEX IF NOT EXISTS "comissoes_beneficiarios_comissao_id_idx" ON "comissoes_beneficiarios"("comissao_id");

CREATE INDEX IF NOT EXISTS "ledger_salon_id_idx" ON "ledger"("salon_id");
CREATE INDEX IF NOT EXISTS "ledger_agendamento_id_idx" ON "ledger"("agendamento_id");
CREATE INDEX IF NOT EXISTS "ledger_tipo_movimento_idx" ON "ledger"("tipo_movimento");

CREATE UNIQUE INDEX IF NOT EXISTS "saldo_profissional_profissional_id_key" ON "saldo_profissional"("profissional_id");
CREATE INDEX IF NOT EXISTS "saldo_profissional_salon_id_idx" ON "saldo_profissional"("salon_id");

-- ==============================================================================
-- CONSTRAINTS E CHAVES ESTRANGEIRAS (FKs)
-- ==============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'usuarios_salon_id_fkey') THEN
        ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'usuarios_profissional_id_fkey') THEN
        ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profissionais_salon_id_fkey') THEN
        ALTER TABLE "profissionais" ADD CONSTRAINT "profissionais_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'clientes_salon_id_fkey') THEN
        ALTER TABLE "clientes" ADD CONSTRAINT "clientes_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'servicos_salon_id_fkey') THEN
        ALTER TABLE "servicos" ADD CONSTRAINT "servicos_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'servico_adicional_servico_id_fkey') THEN
        ALTER TABLE "servico_adicional" ADD CONSTRAINT "servico_adicional_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'servico_adicional_adicional_id_fkey') THEN
        ALTER TABLE "servico_adicional" ADD CONSTRAINT "servico_adicional_adicional_id_fkey" FOREIGN KEY ("adicional_id") REFERENCES "adicionais"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'adicionais_salon_id_fkey') THEN
        ALTER TABLE "adicionais" ADD CONSTRAINT "adicionais_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reguas_comissao_servico_id_fkey') THEN
        ALTER TABLE "reguas_comissao" ADD CONSTRAINT "reguas_comissao_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reguas_comissao_adicional_adicional_id_fkey') THEN
        ALTER TABLE "reguas_comissao_adicional" ADD CONSTRAINT "reguas_comissao_adicional_adicional_id_fkey" FOREIGN KEY ("adicional_id") REFERENCES "adicionais"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agendamentos_salon_id_fkey') THEN
        ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agendamentos_cliente_id_fkey') THEN
        ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agendamentos_profissional_id_fkey') THEN
        ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agendamentos_servico_id_fkey') THEN
        ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agendamentos_adicionais_agendamento_id_fkey') THEN
        ALTER TABLE "agendamentos_adicionais" ADD CONSTRAINT "agendamentos_adicionais_agendamento_id_fkey" FOREIGN KEY ("agendamento_id") REFERENCES "agendamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agendamentos_adicionais_adicional_id_fkey') THEN
        ALTER TABLE "agendamentos_adicionais" ADD CONSTRAINT "agendamentos_adicionais_adicional_id_fkey" FOREIGN KEY ("adicional_id") REFERENCES "adicionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agendamentos_adicionais_profissional_id_fkey') THEN
        ALTER TABLE "agendamentos_adicionais" ADD CONSTRAINT "agendamentos_adicionais_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agendamentos_adicionais_fornecedor_id_fkey') THEN
        ALTER TABLE "agendamentos_adicionais" ADD CONSTRAINT "agendamentos_adicionais_fornecedor_id_fkey" FOREIGN KEY ("fornecedor_id") REFERENCES "profissionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pagamentos_agendamento_id_fkey') THEN
        ALTER TABLE "pagamentos" ADD CONSTRAINT "pagamentos_agendamento_id_fkey" FOREIGN KEY ("agendamento_id") REFERENCES "agendamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'comissoes_agendamento_id_fkey') THEN
        ALTER TABLE "comissoes" ADD CONSTRAINT "comissoes_agendamento_id_fkey" FOREIGN KEY ("agendamento_id") REFERENCES "agendamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'comissoes_beneficiarios_comissao_id_fkey') THEN
        ALTER TABLE "comissoes_beneficiarios" ADD CONSTRAINT "comissoes_beneficiarios_comissao_id_fkey" FOREIGN KEY ("comissao_id") REFERENCES "comissoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'comissoes_beneficiarios_profissional_id_fkey') THEN
        ALTER TABLE "comissoes_beneficiarios" ADD CONSTRAINT "comissoes_beneficiarios_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ledger_salon_id_fkey') THEN
        ALTER TABLE "ledger" ADD CONSTRAINT "ledger_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ledger_agendamento_id_fkey') THEN
        ALTER TABLE "ledger" ADD CONSTRAINT "ledger_agendamento_id_fkey" FOREIGN KEY ("agendamento_id") REFERENCES "agendamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ledger_profissional_id_fkey') THEN
        ALTER TABLE "ledger" ADD CONSTRAINT "ledger_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'saldo_profissional_profissional_id_fkey') THEN
        ALTER TABLE "saldo_profissional" ADD CONSTRAINT "saldo_profissional_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'saldo_profissional_salon_id_fkey') THEN
        ALTER TABLE "saldo_profissional" ADD CONSTRAINT "saldo_profissional_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;
