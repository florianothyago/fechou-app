-- AlterTable
ALTER TABLE "clientes" ADD COLUMN     "aniversario_dia" INTEGER,
ADD COLUMN     "aniversario_mes" INTEGER,
ADD COLUMN     "criado_por" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "origem" TEXT;

-- AlterTable
ALTER TABLE "servicos" ADD COLUMN     "categoria" TEXT,
ADD COLUMN     "descricao_vitrine" TEXT;

-- CreateTable
CREATE TABLE "servico_fotos" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "servico_id" TEXT NOT NULL,
    "caminho" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "autorizacao_declarada_por" TEXT NOT NULL,
    "autorizacao_em" TIMESTAMP(3) NOT NULL,
    "removida_em" TIMESTAMP(3),

    CONSTRAINT "servico_fotos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profissional_servicos" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "profissional_id" TEXT NOT NULL,
    "servico_id" TEXT NOT NULL,

    CONSTRAINT "profissional_servicos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escalas_profissional" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "profissional_id" TEXT NOT NULL,
    "dia_semana" INTEGER NOT NULL,
    "abre_min" INTEGER,
    "fecha_min" INTEGER,

    CONSTRAINT "escalas_profissional_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cliente_cuidados" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "cliente_id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "consentimento_em" TIMESTAMP(3) NOT NULL,
    "consentimento_origem" TEXT NOT NULL,
    "removido_em" TIMESTAMP(3),

    CONSTRAINT "cliente_cuidados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verificacoes_telefone" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "codigo_hash" TEXT NOT NULL,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "consumido_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verificacoes_telefone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "links_pessoais_cliente" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "cliente_id" TEXT NOT NULL,
    "agendamento_origem_id" TEXT,
    "token_hash" TEXT NOT NULL,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "revogado_em" TIMESTAMP(3),
    "ultimo_uso_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "links_pessoais_cliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lista_espera" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "cliente_id" TEXT NOT NULL,
    "profissional_id" TEXT,
    "servico_id" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "periodo" TEXT NOT NULL,
    "posicao" INTEGER NOT NULL,
    "avisada_em" TIMESTAMP(3),
    "expira_em" TIMESTAMP(3),
    "status" TEXT NOT NULL,

    CONSTRAINT "lista_espera_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "servico_fotos_salon_id_idx" ON "servico_fotos"("salon_id");

-- CreateIndex
CREATE UNIQUE INDEX "servico_fotos_servico_id_ordem_key" ON "servico_fotos"("servico_id", "ordem");

-- CreateIndex
CREATE INDEX "profissional_servicos_salon_id_idx" ON "profissional_servicos"("salon_id");

-- CreateIndex
CREATE UNIQUE INDEX "profissional_servicos_salon_id_profissional_id_servico_id_key" ON "profissional_servicos"("salon_id", "profissional_id", "servico_id");

-- CreateIndex
CREATE INDEX "escalas_profissional_salon_id_idx" ON "escalas_profissional"("salon_id");

-- CreateIndex
CREATE UNIQUE INDEX "escalas_profissional_salon_id_profissional_id_dia_semana_key" ON "escalas_profissional"("salon_id", "profissional_id", "dia_semana");

-- CreateIndex
CREATE INDEX "cliente_cuidados_salon_id_idx" ON "cliente_cuidados"("salon_id");

-- CreateIndex
CREATE INDEX "verificacoes_telefone_salon_id_telefone_criado_em_idx" ON "verificacoes_telefone"("salon_id", "telefone", "criado_em");

-- CreateIndex
CREATE UNIQUE INDEX "links_pessoais_cliente_token_hash_key" ON "links_pessoais_cliente"("token_hash");

-- CreateIndex
CREATE INDEX "links_pessoais_cliente_salon_id_idx" ON "links_pessoais_cliente"("salon_id");

-- CreateIndex
CREATE INDEX "lista_espera_salon_id_idx" ON "lista_espera"("salon_id");

-- AddForeignKey
ALTER TABLE "servico_fotos" ADD CONSTRAINT "servico_fotos_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servico_fotos" ADD CONSTRAINT "servico_fotos_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profissional_servicos" ADD CONSTRAINT "profissional_servicos_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profissional_servicos" ADD CONSTRAINT "profissional_servicos_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profissional_servicos" ADD CONSTRAINT "profissional_servicos_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalas_profissional" ADD CONSTRAINT "escalas_profissional_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalas_profissional" ADD CONSTRAINT "escalas_profissional_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cliente_cuidados" ADD CONSTRAINT "cliente_cuidados_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cliente_cuidados" ADD CONSTRAINT "cliente_cuidados_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verificacoes_telefone" ADD CONSTRAINT "verificacoes_telefone_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "links_pessoais_cliente" ADD CONSTRAINT "links_pessoais_cliente_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "links_pessoais_cliente" ADD CONSTRAINT "links_pessoais_cliente_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "links_pessoais_cliente" ADD CONSTRAINT "links_pessoais_cliente_agendamento_origem_id_fkey" FOREIGN KEY ("agendamento_origem_id") REFERENCES "agendamentos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lista_espera" ADD CONSTRAINT "lista_espera_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lista_espera" ADD CONSTRAINT "lista_espera_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lista_espera" ADD CONSTRAINT "lista_espera_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lista_espera" ADD CONSTRAINT "lista_espera_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "escalas_profissional" ADD CONSTRAINT "escalas_profissional_dia_semana_check" CHECK ("dia_semana" BETWEEN 0 AND 6);
