ALTER TABLE "profissionais" ADD COLUMN "apelido" TEXT;
CREATE UNIQUE INDEX "profissionais_salon_id_apelido_key" ON "profissionais"("salon_id","apelido");
ALTER TABLE "profissionais" ADD CONSTRAINT "profissionais_apelido_formato" CHECK ("apelido" IS NULL OR ("apelido" ~ '^[a-z0-9-]{2,30}$' AND "apelido" NOT IN ('agendar','reagendar')));
