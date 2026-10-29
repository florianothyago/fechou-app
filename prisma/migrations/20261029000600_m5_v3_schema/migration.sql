-- AlterTable
ALTER TABLE "fechamentos_caixa" ADD COLUMN     "comandas_abertas" JSONB,
ADD COLUMN     "despesas_gaveta" INTEGER,
ADD COLUMN     "fechado_em" TIMESTAMP(3),
ADD COLUMN     "fechado_por" TEXT,
ADD COLUMN     "troco_inicial" INTEGER;

-- CreateTable
CREATE TABLE "fechamento_caixa_formas" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "fechamento_caixa_id" TEXT NOT NULL,
    "forma" TEXT NOT NULL,
    "esperado" INTEGER NOT NULL,
    "informado" INTEGER NOT NULL,
    "diferenca" INTEGER NOT NULL,
    "motivo" TEXT,

    CONSTRAINT "fechamento_caixa_formas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ajustes_caixa" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "fechamento_caixa_id" TEXT NOT NULL,
    "forma" TEXT NOT NULL,
    "valor_centavos" INTEGER NOT NULL,
    "motivo" TEXT NOT NULL,
    "criado_por_usuario_id" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ajustes_caixa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "despesas" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "valor_centavos" INTEGER NOT NULL,
    "origem" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "competencia" TEXT NOT NULL,
    "paga_em" TIMESTAMP(3),
    "recorrente_id" TEXT,

    CONSTRAINT "despesas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "despesas_recorrentes" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "valor_centavos" INTEGER,
    "dia_do_mes" INTEGER NOT NULL,
    "origem" TEXT NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "despesas_recorrentes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regras_repasse" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "profissional_id" TEXT NOT NULL,
    "frequencia" TEXT NOT NULL,
    "dia_semana" INTEGER,
    "hora" TEXT,

    CONSTRAINT "regras_repasse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fechamento_caixa_formas_salon_id_idx" ON "fechamento_caixa_formas"("salon_id");

-- CreateIndex
CREATE UNIQUE INDEX "fechamento_caixa_formas_fechamento_caixa_id_forma_key" ON "fechamento_caixa_formas"("fechamento_caixa_id", "forma");

-- CreateIndex
CREATE INDEX "ajustes_caixa_salon_id_idx" ON "ajustes_caixa"("salon_id");

-- CreateIndex
CREATE INDEX "despesas_salon_id_idx" ON "despesas"("salon_id");

-- CreateIndex
CREATE UNIQUE INDEX "despesas_salon_id_recorrente_id_competencia_key" ON "despesas"("salon_id", "recorrente_id", "competencia");

-- CreateIndex
CREATE INDEX "despesas_recorrentes_salon_id_idx" ON "despesas_recorrentes"("salon_id");

-- CreateIndex
CREATE UNIQUE INDEX "regras_repasse_profissional_id_key" ON "regras_repasse"("profissional_id");

-- CreateIndex
CREATE INDEX "regras_repasse_salon_id_idx" ON "regras_repasse"("salon_id");

-- AddForeignKey
ALTER TABLE "fechamento_caixa_formas" ADD CONSTRAINT "fechamento_caixa_formas_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fechamento_caixa_formas" ADD CONSTRAINT "fechamento_caixa_formas_fechamento_caixa_id_fkey" FOREIGN KEY ("fechamento_caixa_id") REFERENCES "fechamentos_caixa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ajustes_caixa" ADD CONSTRAINT "ajustes_caixa_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ajustes_caixa" ADD CONSTRAINT "ajustes_caixa_fechamento_caixa_id_fkey" FOREIGN KEY ("fechamento_caixa_id") REFERENCES "fechamentos_caixa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "despesas" ADD CONSTRAINT "despesas_recorrente_id_fkey" FOREIGN KEY ("recorrente_id") REFERENCES "despesas_recorrentes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "despesas_recorrentes" ADD CONSTRAINT "despesas_recorrentes_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regras_repasse" ADD CONSTRAINT "regras_repasse_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regras_repasse" ADD CONSTRAINT "regras_repasse_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

