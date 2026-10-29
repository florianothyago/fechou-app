-- AlterTable
ALTER TABLE "Salon" ADD COLUMN     "aniversario_ativo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "aniversario_texto" TEXT,
ADD COLUMN     "antecedencia_reserva_min" INTEGER NOT NULL DEFAULT 120,
ADD COLUMN     "janela_reserva_dias" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "limite_cancelamento_link_min" INTEGER NOT NULL DEFAULT 1440,
ADD COLUMN     "lista_espera_ativa" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "lista_espera_prazo_min" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "troco_inicial_centavos" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN "papel" TEXT;
UPDATE "usuarios" SET "papel" = CASE WHEN "profissional_id" IS NULL THEN 'gestor' ELSE 'profissional' END;
ALTER TABLE "usuarios" ALTER COLUMN "papel" SET NOT NULL;

-- CreateTable
CREATE TABLE "horarios_funcionamento" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "dia_semana" INTEGER NOT NULL,
    "abre_min" INTEGER,
    "fecha_min" INTEGER,

    CONSTRAINT "horarios_funcionamento_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "horarios_funcionamento_dia_semana_check" CHECK ("dia_semana" BETWEEN 0 AND 6)
);

-- CreateTable
CREATE TABLE "feriados" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "fechado" BOOLEAN NOT NULL DEFAULT true,
    "abre_min" INTEGER,
    "fecha_min" INTEGER,

    CONSTRAINT "feriados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuracao_historico" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "secao" TEXT NOT NULL,
    "antes" JSONB NOT NULL,
    "depois" JSONB NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "configuracao_historico_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "horarios_funcionamento_salon_id_dia_semana_key" ON "horarios_funcionamento"("salon_id", "dia_semana");

-- CreateIndex
CREATE UNIQUE INDEX "feriados_salon_id_data_key" ON "feriados"("salon_id", "data");

-- CreateIndex
CREATE INDEX "configuracao_historico_salon_id_criado_em_idx" ON "configuracao_historico"("salon_id", "criado_em");

-- AddForeignKey
ALTER TABLE "horarios_funcionamento" ADD CONSTRAINT "horarios_funcionamento_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feriados" ADD CONSTRAINT "feriados_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "configuracao_historico" ADD CONSTRAINT "configuracao_historico_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
