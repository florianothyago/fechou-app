-- CreateTable
CREATE TABLE "integracoes_salao" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "numero_exibicao" TEXT,
    "chave_robo_hash" TEXT,
    "segredo_webhook_ref" TEXT,
    "conectado_em" TIMESTAMP(3),

    CONSTRAINT "integracoes_salao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "uso_mensagem_mensal" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "mes" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "quantidade" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "uso_mensagem_mensal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversas_robo" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "pausada_ate" TIMESTAMP(3),
    "motivo_pausa" TEXT,

    CONSTRAINT "conversas_robo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "integracoes_salao_salon_id_idx" ON "integracoes_salao"("salon_id");

-- CreateIndex
CREATE UNIQUE INDEX "integracoes_salao_salon_id_tipo_key" ON "integracoes_salao"("salon_id", "tipo");

-- CreateIndex
CREATE INDEX "uso_mensagem_mensal_salon_id_idx" ON "uso_mensagem_mensal"("salon_id");

-- CreateIndex
CREATE UNIQUE INDEX "uso_mensagem_mensal_salon_id_mes_categoria_key" ON "uso_mensagem_mensal"("salon_id", "mes", "categoria");

-- CreateIndex
CREATE INDEX "conversas_robo_salon_id_idx" ON "conversas_robo"("salon_id");

-- CreateIndex
CREATE UNIQUE INDEX "conversas_robo_salon_id_telefone_key" ON "conversas_robo"("salon_id", "telefone");

-- AddForeignKey
ALTER TABLE "integracoes_salao" ADD CONSTRAINT "integracoes_salao_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "uso_mensagem_mensal" ADD CONSTRAINT "uso_mensagem_mensal_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversas_robo" ADD CONSTRAINT "conversas_robo_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

