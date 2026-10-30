ALTER TABLE "salons" ADD COLUMN "whatsapp" TEXT, ADD COLUMN "instagram" TEXT;
ALTER TABLE "agendamentos" ADD COLUMN "confirmado_em" TIMESTAMP(3), ADD COLUMN "confirmado_por" TEXT;
CREATE TABLE "ausencias_profissional" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "salon_id" TEXT NOT NULL REFERENCES "salons"("id"),
 "profissional_id" TEXT NOT NULL REFERENCES "profissionais"("id"),
 "tipo" TEXT NOT NULL CHECK (tipo IN ('folga','ferias')),
 "inicio" TEXT NOT NULL,
 "fim" TEXT NOT NULL CHECK (fim >= inicio),
 "criado_por" TEXT NOT NULL,
 "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "avisados" JSONB NOT NULL DEFAULT '[]'
);
CREATE INDEX "ausencias_profissional_salon_id_profissional_id_inicio_fim_idx" ON "ausencias_profissional"("salon_id","profissional_id","inicio","fim");
