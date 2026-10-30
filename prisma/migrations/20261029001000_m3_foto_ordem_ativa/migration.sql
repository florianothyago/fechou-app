DROP INDEX "servico_fotos_servico_id_ordem_key";
CREATE UNIQUE INDEX "servico_fotos_servico_id_ordem_ativa_key"
ON "servico_fotos"("servico_id", "ordem") WHERE "removida_em" IS NULL;
