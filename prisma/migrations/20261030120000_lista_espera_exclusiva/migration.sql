ALTER TABLE "lista_espera"
 ADD COLUMN "reservado_ate" TIMESTAMP(3),
 ADD COLUMN "oferta_token" TEXT,
 ADD COLUMN "inicio_oferta" TEXT,
 ADD COLUMN "profissional_oferta_id" TEXT,
 ADD COLUMN "duracao_oferta_min" INTEGER;
CREATE UNIQUE INDEX "lista_espera_oferta_token_key" ON "lista_espera"("oferta_token");
CREATE INDEX "lista_espera_salon_reservado_idx" ON "lista_espera"("salon_id", "reservado_ate");
-- Legacy notices did not reserve a slot. Return them to FIFO for a concrete offer.
UPDATE "lista_espera" SET "status" = 'aguardando', "avisada_em" = NULL, "expira_em" = NULL WHERE "status" = 'avisada';
