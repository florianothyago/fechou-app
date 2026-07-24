-- CreateTable
CREATE TABLE "Salon" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "tema" TEXT NOT NULL DEFAULT 'day',
    "hora_abertura" INTEGER NOT NULL DEFAULT 480,
    "hora_fechamento" INTEGER NOT NULL DEFAULT 1200,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Salon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuarios" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "senha" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "profissional_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profissionais" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "tipoVinculo" TEXT NOT NULL DEFAULT 'comissionada',
    "geraFinanceiro" BOOLEAN NOT NULL DEFAULT true,
    "aluguel_mensal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "profissionais_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clientes" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "clientes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "servicos" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "preco_base" DOUBLE PRECISION NOT NULL,
    "duracao_minutos" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "servicos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "servico_adicional" (
    "id" TEXT NOT NULL,
    "servico_id" TEXT NOT NULL,
    "adicional_id" TEXT NOT NULL,

    CONSTRAINT "servico_adicional_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "adicionais" (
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

-- CreateTable
CREATE TABLE "reguas_comissao" (
    "id" TEXT NOT NULL,
    "servico_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "percentual_a" DOUBLE PRECISION NOT NULL,
    "percentual_b" DOUBLE PRECISION NOT NULL,
    "percentual_c" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "reguas_comissao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reguas_comissao_adicional" (
    "id" TEXT NOT NULL,
    "adicional_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "percentual_a" DOUBLE PRECISION NOT NULL,
    "percentual_b" DOUBLE PRECISION NOT NULL,
    "percentual_c" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "reguas_comissao_adicional_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agendamentos" (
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

-- CreateTable
CREATE TABLE "agendamentos_adicionais" (
    "id" TEXT NOT NULL,
    "agendamento_id" TEXT NOT NULL,
    "adicional_id" TEXT NOT NULL,
    "profissional_id" TEXT NOT NULL,
    "fornecedor_id" TEXT,

    CONSTRAINT "agendamentos_adicionais_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pagamentos" (
    "id" TEXT NOT NULL,
    "agendamento_id" TEXT NOT NULL,
    "forma_pagamento" TEXT NOT NULL,
    "valor_total" DOUBLE PRECISION NOT NULL,
    "valor_servicos" DOUBLE PRECISION NOT NULL,
    "valor_gorjeta" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "data_pagamento" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pagamentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comissoes" (
    "id" TEXT NOT NULL,
    "agendamento_id" TEXT NOT NULL,
    "item_tipo" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "regua_nome" TEXT NOT NULL,
    "valor_item" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comissoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comissoes_beneficiarios" (
    "id" TEXT NOT NULL,
    "comissao_id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "profissional_id" TEXT,
    "valor" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "comissoes_beneficiarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger" (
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

-- CreateTable
CREATE TABLE "saldo_profissional" (
    "id" TEXT NOT NULL,
    "profissional_id" TEXT NOT NULL,
    "saldo_a_pagar" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "salon_id" TEXT NOT NULL,

    CONSTRAINT "saldo_profissional_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Salon_slug_key" ON "Salon"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE INDEX "usuarios_salon_id_idx" ON "usuarios"("salon_id");

-- CreateIndex
CREATE INDEX "usuarios_profissional_id_idx" ON "usuarios"("profissional_id");

-- CreateIndex
CREATE INDEX "profissionais_salon_id_idx" ON "profissionais"("salon_id");

-- CreateIndex
CREATE INDEX "clientes_salon_id_idx" ON "clientes"("salon_id");

-- CreateIndex
CREATE INDEX "servicos_salon_id_idx" ON "servicos"("salon_id");

-- CreateIndex
CREATE INDEX "servico_adicional_servico_id_idx" ON "servico_adicional"("servico_id");

-- CreateIndex
CREATE INDEX "servico_adicional_adicional_id_idx" ON "servico_adicional"("adicional_id");

-- CreateIndex
CREATE UNIQUE INDEX "servico_adicional_servico_id_adicional_id_key" ON "servico_adicional"("servico_id", "adicional_id");

-- CreateIndex
CREATE INDEX "adicionais_salon_id_idx" ON "adicionais"("salon_id");

-- CreateIndex
CREATE INDEX "reguas_comissao_servico_id_idx" ON "reguas_comissao"("servico_id");

-- CreateIndex
CREATE INDEX "reguas_comissao_adicional_adicional_id_idx" ON "reguas_comissao_adicional"("adicional_id");

-- CreateIndex
CREATE INDEX "agendamentos_salon_id_idx" ON "agendamentos"("salon_id");

-- CreateIndex
CREATE INDEX "agendamentos_profissional_id_idx" ON "agendamentos"("profissional_id");

-- CreateIndex
CREATE INDEX "agendamentos_data_hora_idx" ON "agendamentos"("data_hora");

-- CreateIndex
CREATE INDEX "agendamentos_status_idx" ON "agendamentos"("status");

-- CreateIndex
CREATE INDEX "agendamentos_adicionais_agendamento_id_idx" ON "agendamentos_adicionais"("agendamento_id");

-- CreateIndex
CREATE INDEX "pagamentos_agendamento_id_idx" ON "pagamentos"("agendamento_id");

-- CreateIndex
CREATE INDEX "comissoes_agendamento_id_idx" ON "comissoes"("agendamento_id");

-- CreateIndex
CREATE INDEX "comissoes_beneficiarios_comissao_id_idx" ON "comissoes_beneficiarios"("comissao_id");

-- CreateIndex
CREATE INDEX "ledger_salon_id_idx" ON "ledger"("salon_id");

-- CreateIndex
CREATE INDEX "ledger_agendamento_id_idx" ON "ledger"("agendamento_id");

-- CreateIndex
CREATE INDEX "ledger_tipo_movimento_idx" ON "ledger"("tipo_movimento");

-- CreateIndex
CREATE UNIQUE INDEX "saldo_profissional_profissional_id_key" ON "saldo_profissional"("profissional_id");

-- CreateIndex
CREATE INDEX "saldo_profissional_salon_id_idx" ON "saldo_profissional"("salon_id");

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profissionais" ADD CONSTRAINT "profissionais_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servicos" ADD CONSTRAINT "servicos_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servico_adicional" ADD CONSTRAINT "servico_adicional_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servico_adicional" ADD CONSTRAINT "servico_adicional_adicional_id_fkey" FOREIGN KEY ("adicional_id") REFERENCES "adicionais"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adicionais" ADD CONSTRAINT "adicionais_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reguas_comissao" ADD CONSTRAINT "reguas_comissao_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reguas_comissao_adicional" ADD CONSTRAINT "reguas_comissao_adicional_adicional_id_fkey" FOREIGN KEY ("adicional_id") REFERENCES "adicionais"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos_adicionais" ADD CONSTRAINT "agendamentos_adicionais_agendamento_id_fkey" FOREIGN KEY ("agendamento_id") REFERENCES "agendamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos_adicionais" ADD CONSTRAINT "agendamentos_adicionais_adicional_id_fkey" FOREIGN KEY ("adicional_id") REFERENCES "adicionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos_adicionais" ADD CONSTRAINT "agendamentos_adicionais_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos_adicionais" ADD CONSTRAINT "agendamentos_adicionais_fornecedor_id_fkey" FOREIGN KEY ("fornecedor_id") REFERENCES "profissionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagamentos" ADD CONSTRAINT "pagamentos_agendamento_id_fkey" FOREIGN KEY ("agendamento_id") REFERENCES "agendamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comissoes" ADD CONSTRAINT "comissoes_agendamento_id_fkey" FOREIGN KEY ("agendamento_id") REFERENCES "agendamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comissoes_beneficiarios" ADD CONSTRAINT "comissoes_beneficiarios_comissao_id_fkey" FOREIGN KEY ("comissao_id") REFERENCES "comissoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comissoes_beneficiarios" ADD CONSTRAINT "comissoes_beneficiarios_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger" ADD CONSTRAINT "ledger_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger" ADD CONSTRAINT "ledger_agendamento_id_fkey" FOREIGN KEY ("agendamento_id") REFERENCES "agendamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger" ADD CONSTRAINT "ledger_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saldo_profissional" ADD CONSTRAINT "saldo_profissional_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saldo_profissional" ADD CONSTRAINT "saldo_profissional_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
