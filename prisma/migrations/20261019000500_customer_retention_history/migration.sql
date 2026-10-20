-- AlterTable
ALTER TABLE "Salon" ADD COLUMN     "ciclo_retorno_padrao_dias" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "cooldown_promo_dias" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "reativacao_auto" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "webhook_secret" TEXT,
ADD COLUMN     "webhook_url" TEXT;

-- AlterTable
ALTER TABLE "clientes" ADD COLUMN     "opt_out_comunicacao" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "campanhas_comunicacao" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "conteudo" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campanhas_comunicacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mensagens_disparo" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "cliente_id" TEXT NOT NULL,
    "agendamento_id" TEXT,
    "campanha_id" TEXT,
    "tipo" TEXT NOT NULL,
    "canal" TEXT NOT NULL,
    "telefone_destino" TEXT NOT NULL,
    "conteudo" TEXT NOT NULL,
    "wa_me_url" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "motivo_status" TEXT,
    "erro_detalhe" TEXT,
    "chave_idempotencia" TEXT NOT NULL,
    "enviado_em" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mensagens_disparo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "campanhas_comunicacao_salon_id_id_key" ON "campanhas_comunicacao"("salon_id", "id");

-- CreateIndex
CREATE INDEX "mensagens_disparo_salon_id_cliente_id_tipo_enviado_em_idx" ON "mensagens_disparo"("salon_id", "cliente_id", "tipo", "enviado_em");

-- CreateIndex
CREATE UNIQUE INDEX "mensagens_disparo_salon_id_chave_idempotencia_key" ON "mensagens_disparo"("salon_id", "chave_idempotencia");

-- CreateIndex
CREATE UNIQUE INDEX "clientes_salon_id_id_key" ON "clientes"("salon_id", "id");

-- AddForeignKey
ALTER TABLE "campanhas_comunicacao" ADD CONSTRAINT "campanhas_comunicacao_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensagens_disparo" ADD CONSTRAINT "mensagens_disparo_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensagens_disparo" ADD CONSTRAINT "mensagens_disparo_salon_id_cliente_id_fkey" FOREIGN KEY ("salon_id", "cliente_id") REFERENCES "clientes"("salon_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensagens_disparo" ADD CONSTRAINT "mensagens_disparo_salon_id_campanha_id_fkey" FOREIGN KEY ("salon_id", "campanha_id") REFERENCES "campanhas_comunicacao"("salon_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
