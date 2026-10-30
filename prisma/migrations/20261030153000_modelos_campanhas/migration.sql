ALTER TABLE "modelos_mensagem" ADD COLUMN "canal" TEXT NOT NULL DEFAULT 'WHATSAPP', ADD COLUMN "ativo" BOOLEAN NOT NULL DEFAULT true;
DROP INDEX "modelos_mensagem_salon_id_tipo_key";
CREATE UNIQUE INDEX "modelos_mensagem_salon_id_tipo_canal_key" ON "modelos_mensagem"("salon_id","tipo","canal");
ALTER TABLE "campanhas_comunicacao" ADD COLUMN "operacao_id" TEXT, ADD COLUMN "publico" TEXT, ADD COLUMN "canal" TEXT, ADD COLUMN "servico_id" TEXT;
CREATE UNIQUE INDEX "campanhas_comunicacao_salon_id_operacao_id_key" ON "campanhas_comunicacao"("salon_id","operacao_id");
